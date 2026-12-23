import { execFileSync } from "node:child_process";
import type { TestProject } from "vitest/node";

export const IMAGE = "redis:8.8.6-alpine";

const docker = (...input: string[]) => execFileSync("docker", input, { encoding: "utf8" }).trim();

function start(...options: string[]) {
  const command = ["redis-server", "--save", "", ...options];
  const id = docker("run", "--detach", "--rm", "--publish", "127.0.0.1::6379", IMAGE, ...command);

  return { id, port: Number(docker("port", id, "6379/tcp").split(":").at(-1)) };
}

/** Starts real Redis servers of the supported release: one for all tests and one that refuses writes. */
export default function setup(project: TestProject) {
  const server = start();
  // Any upstream makes a server read-only; it does not have to be reachable.
  const readOnly = start("--replicaof", "127.0.0.1", "1");
  project.provide("redisPort", server.port);
  project.provide("readOnlyRedisPort", readOnly.port);

  return () => {
    docker("rm", "--force", server.id, readOnly.id);
  };
}
