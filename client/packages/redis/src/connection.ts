import "server-only";

import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { createClient, createSentinel, ErrorReply } from "redis";

import { durationMetric } from "./telemetry.ts";

export interface RedisNode {
  readonly host: string;
  readonly port: number;
}

/** How to find the primary. */
export type RedisTopology =
  /** One address that leads to the primary. Whether it has replicas makes no difference here. */
  | ({ readonly mode: "standalone" } & RedisNode)
  /** Sentinels that name the current primary. They have their own credentials. */
  | {
      readonly mode: "sentinel";
      readonly master: string;
      readonly nodes: readonly RedisNode[];
      readonly username?: string;
      readonly password?: string;
    };

export interface RedisOptions {
  readonly topology: RedisTopology;
  /** Encrypts every connection and verifies the server against the trusted certificate authorities of Node.js. */
  readonly tls: boolean;
  readonly username?: string;
  readonly password?: string;
  /** Limits each connection attempt and each command. */
  readonly timeoutMilliseconds: number;
}

/** Both modes offer the same commands. */
export type RedisClient = ReturnType<typeof createClient>;

type OpenClient = ReturnType<typeof open>;

/** Redis did not confirm a command. The command may still have taken effect. */
export class RedisUnavailableError extends Error {
  constructor(options?: ErrorOptions) {
    super("Redis did not confirm the operation", options);
    this.name = new.target.name;
  }
}

function open({ topology, tls, username, password, timeoutMilliseconds }: RedisOptions) {
  const socket = {
    ...(tls ? { tls: true as const } : {}),
    connectTimeout: timeoutMilliseconds,
    reconnectStrategy: (attempt: number) => Math.min(50 * 2 ** attempt, 2000) + Math.floor(Math.random() * 100),
  };

  const credentials = {
    ...(username === undefined ? {} : { username }),
    ...(password === undefined ? {} : { password }),
  };

  // A command must fail within its limit instead of running later, after its caller has given up.
  const node = { ...credentials, socket, disableOfflineQueue: true };
  const commandOptions = { timeout: timeoutMilliseconds, rejectInFlight: true };

  switch (topology.mode) {
    case "standalone": {
      return createClient({
        ...node,
        commandOptions,
        socket: { ...socket, host: topology.host, port: topology.port },
      });
    }
    case "sentinel": {
      return createSentinel({
        name: topology.master,
        sentinelRootNodes: [...topology.nodes],
        nodeClientOptions: node,
        sentinelClientOptions: {
          ...(topology.username === undefined ? {} : { username: topology.username }),
          ...(topology.password === undefined ? {} : { password: topology.password }),
          socket,
        },
        commandOptions,
        // This class retries instead, so that no command waits inside the library until a later failover.
        maxCommandRediscovers: 0,
      });
    }
  }
}

async function discard(client: OpenClient): Promise<void> {
  try {
    await client.destroy();
  } catch {
    // The client was closed already.
  }
}

/** #594: a demoted primary keeps its connections, so only a new one reaches the current primary. */
function isDemoted(error: unknown): boolean {
  return error instanceof Error && error.message.startsWith("READONLY");
}

/** One process-wide connection that reconnects in the background and never queues commands while it is offline. */
export class RedisConnection {
  readonly #options: RedisOptions;
  #client: OpenClient;
  /** Whether the current client has reached Redis. Until then it is still trying and must not be replaced. */
  #connected = false;
  readonly #recordCommand = durationMetric("taskmigo.redis.command", "Time until Redis answered or failed a command");

  constructor(options: RedisOptions) {
    this.#options = options;
    this.#client = this.#connect();
  }

  /** Runs one command, waiting briefly for a connection that is still being established. */
  async run<T>(command: (client: RedisClient) => Promise<T>): Promise<T> {
    const startedAt = performance.now();
    let outcome = "unavailable";
    try {
      const reply = await this.#attempt(command);
      outcome = "ok";

      return reply;
    } catch (error) {
      throw new RedisUnavailableError({ cause: error });
    } finally {
      this.#recordCommand(startedAt, { outcome });
    }
  }

  async #attempt<T>(command: (client: RedisClient) => Promise<T>): Promise<T> {
    const client = this.#client;
    try {
      return await this.#execute(client, command);
    } catch (error) {
      if (isDemoted(error)) {
        this.#replace(client);

        // The refused command had no effect and can run again.
        return this.#execute(this.#client, command);
      }
      // A server that stops without closing its connection only shows in commands that time out.
      if (this.#options.topology.mode === "sentinel" && !(error instanceof ErrorReply)) {
        this.#lose(client);
      }
      throw error;
    }
  }

  async #execute<T>(client: OpenClient, command: (client: RedisClient) => Promise<T>): Promise<T> {
    if (!client.isReady) {
      await once(client, "ready", { signal: AbortSignal.timeout(this.#options.timeoutMilliseconds) });
    }

    return command(client as RedisClient);
  }

  #connect(): OpenClient {
    const client = open(this.#options);
    // Failed commands report an outage to their caller; an unhandled event would end the process.
    client.on("error", () => {});

    client.on("client-error", ({ type }: { type: string }) => {
      if (type === "MASTER") {
        this.#lose(client);
      }
    });

    void this.#establish(client);

    return client;
  }

  /** The Sentinel client gives up when no server answers the first attempt. */
  async #establish(client: OpenClient): Promise<void> {
    do {
      try {
        await client.connect();
        this.#connected = this.#client === client;

        return;
      } catch {
        await delay(this.#options.timeoutMilliseconds, undefined, { ref: false });
      }
    } while (this.#client === client);
  }

  /**
   * #594: a Sentinel client that lost its primary looks for another one only while a command runs, and only at the
   * addresses it knew last. A new client looks at once, starting from the configured Sentinels.
   */
  #lose(client: OpenClient): void {
    if (this.#connected) {
      this.#replace(client);
    }
  }

  /** Concurrent commands may all report the same connection; only the first one replaces it. */
  #replace(refused: OpenClient): void {
    if (this.#client === refused) {
      this.#connected = false;
      this.#client = this.#connect();
      void discard(refused);
    }
  }

  close(): void {
    void discard(this.#client);
  }
}
