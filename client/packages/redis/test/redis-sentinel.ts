import { execFileSync } from "node:child_process";
import { once } from "node:events";
import { createConnection, createServer, type AddressInfo } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

import type { RedisOptions } from "../src/index.ts";
import { IMAGE } from "./redis-server.ts";

const START = fileURLToPath(new URL("../../../../deploy/redis/start.sh", import.meta.url));
const PROCESSES = 5;

const docker = (...command: string[]) => execFileSync("docker", command, { encoding: "utf8" }).trim();

/** Every process announces the port that it listens on, so the published ports must be the same ones. */
async function freePorts(count: number): Promise<number> {
  for (;;) {
    const base = 20_000 + Math.floor(Math.random() * 10_000);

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
  }
}

/**
 * A primary, a replica and three Sentinels. One fixed address leads to a Sentinel, like a Kubernetes Service, so a
 * client can exist before the servers do. Every start gives the servers other addresses.
 */
export async function redisSentinel() {
  let base = 0;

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
      const ports = `${base}-${base + PROCESSES - 1}`;

      container = docker(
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

      while (!docker("logs", container).includes("is ready")) {
        await delay(100);
      }
    },
    /** Kills the primary without any shutdown. */
    losePrimary() {
      docker("exec", container, "pkill", "-9", "-f", `redis-server.*:${base}`);
    },
    stop() {
      if (container) {
        docker("rm", "--force", container);
        container = "";
      }
    },
    close() {
      this.stop();
      service.close();
    },
  };
}
