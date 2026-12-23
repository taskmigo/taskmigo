import "server-only";

import type { RenewalLock } from "@taskmigo/auth";
import type { LockPolicy, RedisLocks } from "@taskmigo/redis";

/**
 * The lease outlasts the slowest renewal: provider discovery and one refresh of at most 8 seconds each, then three
 * attempts to store the successor. Waiting requests give up earlier and report a temporary failure.
 */
const POLICY: LockPolicy = { waitMilliseconds: 10_000, leaseMilliseconds: 25_000 };

/** Renews one login at a time across all instances. Other logins, also of the same user, are unaffected. */
export function redisRenewalLock(locks: RedisLocks, policy = POLICY): RenewalLock {
  return async (reference, renewal) => {
    const lease = await locks.acquire({ capability: "session-renewal", resource: reference }, policy);
    try {
      return await renewal();
    } finally {
      await lease.release();
    }
  };
}
