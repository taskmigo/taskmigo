import "server-only";

import { createHash, randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { trace } from "@opentelemetry/api";

import type { RedisConnection } from "./connection.ts";
import { durationMetric } from "./telemetry.ts";

export interface LockKey {
  /** The low-cardinality purpose of the lock, such as `session-renewal`. It appears in telemetry. */
  readonly capability: string;
  /** The resource identity. It is hashed before it leaves the process. */
  readonly resource: string;
}

export interface LockPolicy {
  /** The longest time to wait for a busy lock. Zero tries once. */
  readonly waitMilliseconds: number;
  /** The time after which an unreleased lock becomes free. It is never extended, so it must exceed the operation. */
  readonly leaseMilliseconds: number;
}

/** One acquisition of a lock. */
export interface LockLease {
  /**
   * Releases the lock only while this acquisition still owns it. Never rejects.
   * Resolves to `false` if ownership ended earlier or cannot be confirmed, so other work may have overlapped.
   */
  release(): Promise<boolean>;
}

/** The lock is not owned, so the protected work must not run. */
export class LockNotAcquiredError extends Error {
  readonly reason: "contended" | "cancelled" | "unavailable";

  constructor(reason: LockNotAcquiredError["reason"], options?: ErrorOptions) {
    super("Distributed lock was not acquired: " + reason, options);
    this.name = new.target.name;
    this.reason = reason;
  }
}

const RELEASE = `
if redis.call("get", KEYS[1]) == ARGV[1] then return redis.call("del", KEYS[1]) end
return 0`;

const INITIAL_BACKOFF_MILLISECONDS = 10;
const MAXIMUM_BACKOFF_MILLISECONDS = 200;

/**
 * Exclusive locks shared by every process that uses the same key prefix. Locks are not reentrant.
 *
 * A lock coordinates work; it does not protect data. Its lease can end while the owner is paused or Redis fails over,
 * so the consumer must also reject stale writes in the store it changes.
 */
export class RedisLocks {
  readonly #redis: RedisConnection;
  readonly #keyPrefix: string;
  readonly #recordAcquire = durationMetric("taskmigo.lock.acquire", "Time spent waiting for a distributed lock");
  readonly #recordHold = durationMetric("taskmigo.lock.hold", "Time from acquiring a distributed lock to its release");

  constructor(redis: RedisConnection, keyPrefix: string) {
    this.#redis = redis;
    this.#keyPrefix = keyPrefix;
  }

  /** Waits for the lock within the policy. Rejects with {@link LockNotAcquiredError} when it is not owned. */
  acquire(key: LockKey, policy: LockPolicy, signal?: AbortSignal): Promise<LockLease> {
    return trace.getTracer("taskmigo.redis").startActiveSpan("taskmigo.lock.acquire", async (span) => {
      const startedAt = performance.now();
      let outcome = "failed";
      try {
        const lease = await this.#awaitLock(key, policy, signal);
        outcome = "acquired";

        return lease;
      } catch (error) {
        if (error instanceof LockNotAcquiredError) {
          outcome = error.reason;
        }
        throw error;
      } finally {
        const attributes = { capability: key.capability, outcome };
        span.setAttributes(attributes);
        span.end();
        this.#recordAcquire(startedAt, attributes);
      }
    });
  }

  async #awaitLock(key: LockKey, policy: LockPolicy, signal: AbortSignal | undefined): Promise<LockLease> {
    const name = [
      this.#keyPrefix,
      "lock",
      key.capability,
      createHash("sha256").update(key.resource, "utf8").digest("hex"),
    ].join(":");

    const owner = randomUUID();
    const deadline = performance.now() + policy.waitMilliseconds;
    let backoff = INITIAL_BACKOFF_MILLISECONDS;

    while (!(await this.#tryAcquire(name, owner, policy.leaseMilliseconds, signal))) {
      const remaining = deadline - performance.now();
      if (remaining <= 0) {
        throw new LockNotAcquiredError("contended");
      }

      await delay(Math.min(remaining, backoff * (0.5 + Math.random() / 2)), undefined, signal ? { signal } : {}).catch(
        (error: unknown) => {
          throw new LockNotAcquiredError("cancelled", { cause: error });
        },
      );

      backoff = Math.min(backoff * 2, MAXIMUM_BACKOFF_MILLISECONDS);
    }

    return this.#lease(key, name, owner);
  }

  async #tryAcquire(name: string, owner: string, lease: number, signal: AbortSignal | undefined): Promise<boolean> {
    if (signal?.aborted) {
      throw new LockNotAcquiredError("cancelled", { cause: signal.reason });
    }
    try {
      const reply = await this.#redis.run((client) =>
        client.set(name, owner, { condition: "NX", expiration: { type: "PX", value: lease } }),
      );

      return reply === "OK";
    } catch (error) {
      // The lost reply may belong to a successful SET. Without this attempt the lock would stay until its lease ends.
      await this.#deleteOwned(name, owner);
      throw new LockNotAcquiredError("unavailable", { cause: error });
    }
  }

  async #deleteOwned(name: string, owner: string): Promise<"released" | "lost" | "unconfirmed"> {
    try {
      const deleted = await this.#redis.run((client) => client.eval(RELEASE, { keys: [name], arguments: [owner] }));

      return deleted === 1 ? "released" : "lost";
    } catch {
      return "unconfirmed";
    }
  }

  #lease(key: LockKey, name: string, owner: string): LockLease {
    const startedAt = performance.now();
    const held = trace.getTracer("taskmigo.redis").startSpan("taskmigo.lock.hold");

    let released: Promise<boolean> | undefined;

    const release = async () => {
      const outcome = await this.#deleteOwned(name, owner);
      const attributes = { capability: key.capability, outcome };
      held.setAttributes(attributes);
      held.end();
      this.#recordHold(startedAt, attributes);

      return outcome === "released";
    };

    return { release: () => (released ??= release()) };
  }
}
