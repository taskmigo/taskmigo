import "server-only";

import { createHash } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import type { Session, SessionReference, SessionStore, StoredSession } from "@taskmigo/auth";
import { SealedValue } from "@taskmigo/foundation/node/sealed-value";
import type { RedisConnection } from "@taskmigo/redis";

export interface RedisSessionStoreOptions {
  readonly keyPrefix: string;
  /** The whole lifetime of a login. Renewal does not extend it. */
  readonly maxAgeSeconds: number;
  readonly secret: string;
  readonly version: string;
  readonly additionalAuthenticatedData: string;
  readonly parse: (value: unknown) => Session | undefined;
}

const CREATE = `
redis.call("hset", KEYS[1], "revision", "1", "state", ARGV[1])
return redis.call("expire", KEYS[1], ARGV[2])`;

// The second branch recognizes this very write, so a caller that lost the reply can repeat it safely.
const REPLACE = `
local revision = redis.call("hget", KEYS[1], "revision")
if revision == ARGV[1] then
  redis.call("hset", KEYS[1], "revision", ARGV[2], "state", ARGV[3])
  return 1
end
if revision == ARGV[2] and redis.call("hget", KEYS[1], "state") == ARGV[3] then return 1 end
return 0`;

const REMOVE = `
if ARGV[1] == "" or redis.call("hget", KEYS[1], "revision") == ARGV[1] then return redis.call("del", KEYS[1]) end
return 0`;

const REPLACE_ATTEMPTS = 3;
const REPLACE_BACKOFF_MILLISECONDS = 200;

/**
 * Keeps each login in one Redis hash: a plain revision that scripts compare, and the session sealed with it.
 *
 * The seal binds the session to its login and revision, so a record that was copied or rolled back inside Redis does
 * not open. Keys contain a digest because the reference itself identifies the browser.
 */
export class RedisSessionStore implements SessionStore {
  readonly #redis: RedisConnection;
  readonly #options: RedisSessionStoreOptions;

  constructor(redis: RedisConnection, options: RedisSessionStoreOptions) {
    this.#redis = redis;
    this.#options = options;
  }

  async create(reference: SessionReference, session: Session): Promise<void> {
    const state = this.#seal(reference, 1).encode(session);
    await this.#evaluate(CREATE, reference, state, String(this.#options.maxAgeSeconds));
  }

  async read(reference: SessionReference): Promise<StoredSession | undefined> {
    const record = await this.#redis.run((client) => client.hGetAll(this.#key(reference)));
    const revision = Number(record["revision"]);
    const session = this.#seal(reference, revision).decode(record["state"]);

    return session && { session, revision };
  }

  async replace(reference: SessionReference, previous: StoredSession, successor: Session): Promise<boolean> {
    const revision = previous.revision + 1;
    const state = this.#seal(reference, revision).encode(successor);

    // The provider has already consumed the previous grant, so a short outage must not lose its only successor.
    for (let attempt = 1; ; attempt++) {
      try {
        return (await this.#evaluate(REPLACE, reference, String(previous.revision), String(revision), state)) === 1;
      } catch (error) {
        if (attempt === REPLACE_ATTEMPTS) {
          throw error;
        }
        await delay(REPLACE_BACKOFF_MILLISECONDS * attempt);
      }
    }
  }

  async remove(reference: SessionReference, unchanged?: StoredSession): Promise<void> {
    await this.#evaluate(REMOVE, reference, unchanged ? String(unchanged.revision) : "");
  }

  #evaluate(script: string, reference: SessionReference, ...input: string[]): Promise<unknown> {
    return this.#redis.run((client) => client.eval(script, { keys: [this.#key(reference)], arguments: input }));
  }

  #key(reference: SessionReference): string {
    return this.#options.keyPrefix + ":session:" + createHash("sha256").update(reference, "utf8").digest("hex");
  }

  #seal(reference: SessionReference, revision: number): SealedValue<Session> {
    const { secret, version, additionalAuthenticatedData, parse } = this.#options;

    return new SealedValue({
      secret,
      version,
      context: [additionalAuthenticatedData, reference, revision].join(":"),
      parse,
    });
  }
}
