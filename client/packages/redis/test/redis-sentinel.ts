import { execFile } from "node:child_process";
import { once } from "node:events";
import { createConnection, createServer, type AddressInfo } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

import type { RedisOptions } from "../src/index.ts";
import { IMAGE } from "./redis-server.ts";

const START = fileURLToPath(new URL("../../../../deploy/redis/start.sh", import.meta.url));
const PROCESSES = 5;

// Tests run concurrently, so a synchronous call would stall the timers and sockets of the others.
const run = promisify(execFile);

async function docker(...command: string[]) {
  const { stdout } = await run("docker", command);

  return stdout.trim();
}

// The ranges that instances of this process hold. A probe cannot see a range whose container has not published yet.
const reserved = new Set<number>();

/** Every process announces the port that it listens on, so the published ports must be the same ones. */
async function freePorts(count: number): Promise<number> {
  for (;;) {
    const base = 20_000 + count * Math.floor(Math.random() * (10_000 / count));
    if (reserved.has(base)) {
      continue;
    }
    reserved.add(base);

    const servers = await Promise.allSettled(
      Array.from(
        { length: count },
        (_, offset) =>
          new Promise<ReturnType<typeof createServer>>((resolve, reject) => {
            const server = createServer().once("error", reject);
            server.listen(base + offset, "127.0.0.1", () => resolve(server));
          }),
      ),
    );

    const open = servers.flatMap((server) => (server.status === "fulfilled" ? [server.value] : []));
    const free = open.map((server) => (server.address() as AddressInfo).port);
    await Promise.all(open.map((server) => new Promise((resolve) => server.close(resolve))));
    if (free.length === count) {
      return base;
    }
    reserved.delete(base);
  }
}

/**
 * A primary, a replica and three Sentinels. One fixed address leads to a Sentinel, like a Kubernetes Service, so a
 * client can exist before the servers do. Every start gives the servers other addresses.
 */
export async function redisSentinel() {
  let base = 0;
  // Held until close: the address leads to the last range even while the servers are stopped.
  const ranges: number[] = [];

  const service = createServer((client) => {
    const sentinel = createConnection(base + 2, "127.0.0.1");
    client.on("error", () => sentinel.destroy()).on("close", () => sentinel.destroy());
    sentinel.on("error", () => client.destroy()).on("close", () => client.destroy());
    client.pipe(sentinel).pipe(client);
  }).listen(0, "127.0.0.1");

  await once(service, "listening");

  const options: RedisOptions = {
    topology: {
      mode: "sentinel",
      master: "taskmigo",
      nodes: [{ host: "127.0.0.1", port: (service.address() as AddressInfo).port }],
      username: "sentinel",
      password: "sentinel-password",
    },
    tls: false,
    username: "client",
    password: "client-password",
    timeoutMilliseconds: 1000,
  };

  let container = "";

  return {
    options,
    async start() {
      base = await freePorts(PROCESSES);
      ranges.push(base);
      const ports = `${base}-${base + PROCESSES - 1}`;

      container = await docker(
        "run",
        "--detach",
        "--rm",
        "--publish",
        `127.0.0.1:${ports}:${ports}`,
        "--env",
        "REDIS_MODE=sentinel",
        "--env",
        `REDIS_BASE_PORT=${base}`,
        "--env",
        "REDIS_WEB_PASSWORD=web-password",
        "--env",
        "REDIS_CLIENT_PASSWORD=client-password",
        "--env",
        "REDIS_SENTINEL_PASSWORD=sentinel-password",
        "--volume",
        `${START}:/start.sh:ro`,
        IMAGE,
        "sh",
        "/start.sh",
      );

      let logs = await docker("logs", container);
      while (!logs.includes("is ready")) {
        await delay(100);
        logs = await docker("logs", container);
      }
    },
    /** Kills the primary without any shutdown. */
    async losePrimary() {
      await docker("exec", container, "pkill", "-9", "-f", `redis-server.*:${base}`);
    },
    async stop() {
      if (container) {
        await docker("rm", "--force", container);
        container = "";
      }
    },
    async close() {
      await this.stop();
      service.close();
      for (const range of ranges) {
        reserved.delete(range);
      }
    },
  };
}
