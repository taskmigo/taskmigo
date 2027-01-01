import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { createConnection, createServer, type AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { metrics } from "@opentelemetry/api";
import {
  AggregationTemporality,
  InMemoryMetricExporter,
  MeterProvider,
  PeriodicExportingMetricReader,
  type Histogram,
} from "@opentelemetry/sdk-metrics";
import { afterAll, beforeEach, describe, expect, inject, test } from "vitest";

import { RedisConnection, RedisLocks, RedisUnavailableError, type LockKey } from "./index.ts";
import { Features } from "../../../test/tags";

const connect = (port = inject("redisPort")) =>
  new RedisConnection({
    topology: { mode: "standalone", host: "127.0.0.1", port },
    tls: false,
    timeoutMilliseconds: 1000,
  });

const [firstConnection, secondConnection] = [connect(), connect()];

const [first, second] = [
  new RedisLocks(firstConnection, "test:client"),
  new RedisLocks(secondConnection, "test:client"),
];

const tryOnce = { waitMilliseconds: 0, leaseMilliseconds: 30_000 };
const wait = { waitMilliseconds: 10_000, leaseMilliseconds: 30_000 };
let key: LockKey;

beforeEach(() => {
  key = { capability: "test-resource", resource: randomUUID() };
});

afterAll(() => {
  firstConnection.close();
  secondConnection.close();
});

describe("RedisLocks", { tags: [Features.Authentication, Features.Platform] }, () => {
  test("lets one owner at a time through across two processes", async () => {
    const contender = fileURLToPath(new URL("../test/contender.ts", import.meta.url));

    const outputs = await Promise.all(
      [1, 2].map(() =>
        promisify(execFile)(process.execPath, [
          "--conditions=react-server",
          contender,
          String(inject("redisPort")),
          key.resource,
          "20",
        ]),
      ),
    );

    const results = outputs.map(
      ({ stdout }) => JSON.parse(stdout) as { pid: number; completed: number; maximum: number },
    );

    expect(new Set(results.map(({ pid }) => pid)).size).toBe(2);

    expect(results.map(({ completed, maximum }) => ({ completed, maximum }))).toEqual([
      { completed: 20, maximum: 1 },
      { completed: 20, maximum: 1 },
    ]);
  });

  test("does not block other resources or other installations", async () => {
    const owned = await first.acquire(key, tryOnce);
    const otherResource = await second.acquire({ ...key, resource: randomUUID() }, tryOnce);
    const otherInstallation = await new RedisLocks(secondConnection, "other:client").acquire(key, tryOnce);

    expect(await Promise.all([owned.release(), otherResource.release(), otherInstallation.release()])).toEqual([
      true,
      true,
      true,
    ]);
  });

  test("reports contention when the wait time ends", async () => {
    await first.acquire(key, tryOnce);
    const started = performance.now();

    await expect(second.acquire(key, { ...tryOnce, waitMilliseconds: 200 })).rejects.toMatchObject({
      reason: "contended",
    });

    const waited = performance.now() - started;
    expect(waited).toBeGreaterThanOrEqual(200);
    expect(waited).toBeLessThan(2000);
  });

  test("stops waiting when the caller cancels", async () => {
    await first.acquire(key, tryOnce);
    const waiting = second.acquire(key, wait, AbortSignal.timeout(50));

    await expect(waiting).rejects.toMatchObject({ reason: "cancelled" });
  });

  test("cannot release a successor's lock after the lease expires", async () => {
    const stale = await first.acquire(key, { ...tryOnce, leaseMilliseconds: 50 });
    const successor = await second.acquire(key, wait);

    expect(await stale.release()).toBe(false);
    await expect(first.acquire(key, tryOnce)).rejects.toMatchObject({ reason: "contended" });
    expect(await successor.release()).toBe(true);
    expect(await successor.release()).toBe(true);
  });

  test("stores a hashed resource with an expiry", async () => {
    await first.acquire({ capability: "secret-resource", resource: "session-reference" }, tryOnce);
    const names = await firstConnection.run((client) => client.keys("test:client:lock:secret-resource:*"));

    expect(names).toEqual([expect.stringMatching(/^test:client:lock:secret-resource:[0-9a-f]{64}$/)]);
    expect(await firstConnection.run((client) => client.pTTL(names[0]!))).toBeGreaterThan(0);
  });
});

describe("RedisConnection", { tags: [Features.Authentication, Features.Platform] }, () => {
  test("fails within its limit when Redis cannot be reached, without granting a lock", async () => {
    const unreachable = connect(1);
    const started = performance.now();

    await expect(unreachable.run((client) => client.get("key"))).rejects.toBeInstanceOf(RedisUnavailableError);

    await expect(new RedisLocks(unreachable, "test:client").acquire(key, wait)).rejects.toMatchObject({
      reason: "unavailable",
    });

    expect(performance.now() - started).toBeLessThan(5000);
    unreachable.close();
  });

  test("abandons a command that Redis accepted but does not answer", async () => {
    const paused = connect();
    await paused.run((client) => client.ping());
    await firstConnection.run((client) => client.sendCommand(["CLIENT", "PAUSE", "1500", "ALL"]));
    const started = performance.now();

    await expect(paused.run((client) => client.get("key"))).rejects.toBeInstanceOf(RedisUnavailableError);
    expect(performance.now() - started).toBeLessThan(1400);

    // The pause ends by itself and the same connection serves later commands.
    await expect
      .poll(() => paused.run((client) => client.ping()).catch(() => "unavailable"), { timeout: 5000 })
      .toBe("PONG");

    paused.close();
  });

  test("reaches the server now behind the address when the connected one turns read-only", async () => {
    const targets = [inject("readOnlyRedisPort"), inject("redisPort")];

    const address = createServer((client) => {
      const server = createConnection(targets.shift()!, "127.0.0.1");
      client.on("error", () => server.destroy()).on("close", () => server.destroy());
      server.on("error", () => client.destroy()).on("close", () => client.destroy());
      client.pipe(server).pipe(client);
    }).listen(0, "127.0.0.1");

    await once(address, "listening");
    const connection = connect((address.address() as AddressInfo).port);
    await connection.run((client) => client.ping());

    await expect(new RedisLocks(connection, "test:client").acquire(key, wait)).resolves.toBeDefined();
    expect(targets).toEqual([]);

    connection.close();
    address.close();
  });
});

test(
  "measures waits, holds and commands without identifying the resource",
  { tags: [Features.Authentication, Features.Platform] },
  async () => {
    const exporter = new InMemoryMetricExporter(AggregationTemporality.CUMULATIVE);
    const reader = new PeriodicExportingMetricReader({ exporter });
    metrics.setGlobalMeterProvider(new MeterProvider({ readers: [reader] }));
    const connection = connect();
    const locks = new RedisLocks(connection, "test:client");

    const lease = await locks.acquire(key, tryOnce);
    await expect(locks.acquire(key, tryOnce)).rejects.toMatchObject({ reason: "contended" });
    await lease.release();
    const expiring = await locks.acquire(key, { ...tryOnce, leaseMilliseconds: 1 });
    await new Promise((resolve) => setTimeout(resolve, 20));
    await expiring.release();
    await reader.forceFlush();

    const points = exporter
      .getMetrics()
      .at(-1)!
      .scopeMetrics.flatMap(({ metrics: recorded }) =>
        recorded.flatMap(({ descriptor, dataPoints }) =>
          dataPoints.map(({ attributes, value }) => [descriptor.name, attributes, (value as Histogram).count]),
        ),
      );

    const capability = key.capability;

    expect(points).toEqual(
      expect.arrayContaining([
        ["taskmigo.lock.acquire", { capability, outcome: "acquired" }, 2],
        ["taskmigo.lock.acquire", { capability, outcome: "contended" }, 1],
        ["taskmigo.lock.hold", { capability, outcome: "released" }, 1],
        ["taskmigo.lock.hold", { capability, outcome: "lost" }, 1],
        ["taskmigo.redis.command", { outcome: "ok" }, expect.any(Number)],
      ]),
    );

    expect(JSON.stringify(points)).not.toContain(key.resource);

    connection.close();
    metrics.disable();
  },
);
