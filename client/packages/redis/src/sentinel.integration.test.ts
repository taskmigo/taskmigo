// @module-tag feature/authentication
// @module-tag feature/platform

import { setTimeout as delay } from "node:timers/promises";

import { afterEach, describe, expect, test, vi } from "vitest";
import { RedisConnection, RedisLocks } from "./index.ts";
import { redisSentinel } from "../test/redis-sentinel.ts";

const wait = { waitMilliseconds: 0, leaseMilliseconds: 30_000 };
const key = "taskmigo:client:session:any";
const renewal = { capability: "test", resource: "any" };
const recovery = { timeout: 30_000, interval: 250 };

describe("Redis Sentinel", { timeout: 90_000 }, () => {
  const cleanup: (() => void)[] = [];

  afterEach(() => {
    for (const clean of cleanup.splice(0)) {
      clean();
    }
  });

  test("connects once the servers start, and follows a failover without losing replicated data", async () => {
    const redis = await redisSentinel();
    const connection = new RedisConnection(redis.options);

    cleanup.push(
      () => connection.close(),
      () => redis.close(),
    );

    const locks = new RedisLocks(connection, "taskmigo:client");

    await expect(connection.run((client) => client.get(key))).rejects.toThrow("Redis did not confirm");
    await redis.start();
    await vi.waitFor(async () => connection.run((client) => client.hSet(key, "revision", "1")), recovery);

    const lease = await locks.acquire(renewal, wait);
    await expect(locks.acquire(renewal, wait)).rejects.toThrow("contended");
    expect(await lease.release()).toBe(true);

    redis.losePrimary();
    await vi.waitFor(async () => connection.run((client) => client.hSet(key, "owner", "after failover")), recovery);

    const record = await connection.run((client) => client.hGetAll(key));
    expect({ ...record }).toEqual({ revision: "1", owner: "after failover" });
    const next = await locks.acquire(renewal, wait);
    expect(await next.release()).toBe(true);
  });

  test("answers within its limit while every server is gone, and recovers", async () => {
    const redis = await redisSentinel();
    const connection = new RedisConnection(redis.options);

    cleanup.push(
      () => connection.close(),
      () => redis.close(),
    );

    await redis.start();
    const read = () => connection.run((client) => client.get(key));
    await vi.waitFor(read, recovery);

    redis.stop();
    for (let attempt = 0; attempt < 5; attempt++) {
      const startedAt = performance.now();
      await expect(read()).rejects.toThrow("Redis did not confirm");
      expect(performance.now() - startedAt).toBeLessThan(2500);
    }

    // The restarted servers have other addresses, and the client must find them without waiting for a command.
    await redis.start();
    await delay(5000);
    await read();
  });

  test("recovers from an outage that no command noticed", async () => {
    const redis = await redisSentinel();
    const connection = new RedisConnection(redis.options);

    cleanup.push(
      () => connection.close(),
      () => redis.close(),
    );

    await redis.start();
    const read = () => connection.run((client) => client.get(key));
    await vi.waitFor(read, recovery);

    redis.stop();
    await delay(2000);
    await redis.start();
    await delay(5000);

    await read();
  });
});
