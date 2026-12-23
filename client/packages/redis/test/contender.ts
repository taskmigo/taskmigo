/**
 * A separate operating-system process that competes for one lock. While it owns the lock it raises a shared counter
 * in Redis, so overlapping owners in any process are observable.
 */
import { RedisConnection, RedisLocks } from "../src/index.ts";

const [port, resource, rounds] = process.argv.slice(2);

const redis = new RedisConnection({
  topology: { mode: "standalone", host: "127.0.0.1", port: Number(port) },
  tls: false,
  timeoutMilliseconds: 2000,
});

const locks = new RedisLocks(redis, "test:client");
const counter = "occupancy:" + resource;

let maximum = 0;

await Promise.all(
  Array.from({ length: Number(rounds) }, async () => {
    const lease = await locks.acquire(
      { capability: "contention", resource: resource! },
      { waitMilliseconds: 20_000, leaseMilliseconds: 30_000 },
    );

    maximum = Math.max(maximum, await redis.run((client) => client.incr(counter)));
    await redis.run((client) => client.decr(counter));
    await lease.release();
  }),
);

redis.close();
process.stdout.write(JSON.stringify({ pid: process.pid, completed: Number(rounds), maximum }));
