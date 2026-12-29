/**
 * Runs the scenarios of a review in `results/inspect/` against the real application and the mock backend.
 * `--serve` keeps them running for browsing instead, until the process is stopped.
 * `--no-build` reuses the last build; the other arguments go to Playwright.
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { connect } from "node:net";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));
const started = Date.now();
const elapsed = () => Math.round((Date.now() - started) / 1000) + "s";

function run(command: string, args: string[]) {
  const { status } = spawnSync(command, args, { cwd: root, stdio: "inherit" });
  if (status !== 0) process.exitCode = status ?? 1;
  return status === 0;
}

const listening = (port: number) =>
  new Promise<boolean>((resolve) => {
    const socket = connect(port, "127.0.0.1", () => {
      socket.end();
      resolve(true);
    });
    socket.on("error", () => resolve(false));
  });

/** Starts Redis when none listens. Returns the process to stop afterwards, or null when Redis is missing. */
async function startRedis() {
  if (await listening(6379)) return undefined;
  const redis = spawn("redis-server", ["--save", "", "--appendonly", "no", "--bind", "127.0.0.1"], { stdio: "ignore" });
  redis.on("error", () => {});
  // Playwright blocks this process, so a missing Redis has to be reported before it starts.
  for (let attempt = 0; attempt < 50 && !(await listening(6379)); attempt++) await sleep(100);
  if (await listening(6379)) return redis;
  redis.kill();
  console.error("Redis does not listen on port 6379, and redis-server did not start.");
  process.exitCode = 1;
  return null;
}

/** Starts the servers of the visual tests and keeps them running until this process is stopped. */
async function serve() {
  const { default: config } = await import("../playwright.config.ts");
  const servers = [config.webServer ?? []].flat();
  // A server that is already there would answer for the build under review.
  for (const { url } of servers) {
    const port = Number(new URL(url!).port);
    if (await listening(port)) {
      console.error(`Port ${port} is in use. Stop the other run first.`);
      process.exitCode = 1;
      return;
    }
  }
  let stop = () => {};
  const stopped = new Promise<void>((resolve) => (stop = resolve));
  process.once("SIGINT", stop).once("SIGTERM", stop).once("SIGHUP", stop);
  let failed = false;
  let stopping = false;
  // Each server gets its own process group, so that stopping it also stops what its shell started.
  const children = servers.map(({ command, cwd, env }) => {
    const child = spawn(command, {
      cwd: cwd ?? root + "visual",
      env: { ...process.env, ...env },
      shell: true,
      detached: true,
      stdio: "inherit",
    });
    child.on("exit", () => {
      failed = true;
      stop();
    });
    return child;
  });
  const ready = async () => {
    for (const { url } of servers)
      while (
        !(await fetch(url!).then(
          (response) => response.status < 500,
          () => false,
        ))
      ) {
        if (stopping) return;
        await sleep(200);
      }
    console.log(`Ready at ${config.use!.baseURL}, user preview, password preview. Stop with: kill ${process.pid}`);
  };
  void ready();
  await stopped;
  stopping = true;
  if (failed) process.exitCode = 1;
  for (const child of children) {
    child.removeAllListeners("exit");
    try {
      process.kill(-child.pid!);
    } catch {
      // The group has ended already.
    }
  }
}

async function main() {
  process.env["INSPECT_RUN"] = new Date().toISOString().replaceAll(":", "-");
  const args = process.argv.slice(2);
  const build = !args.includes("--no-build");
  if (build) {
    if (!existsSync(root + "client/node_modules") && !run("pnpm", ["--dir", "client", "install", "--frozen-lockfile"]))
      return;
    if (!run("pnpm", ["--dir", "client", "preview:build"])) return;
    console.log("Built in " + elapsed());
  }
  const redis = await startRedis();
  if (redis === null) return;
  try {
    if (args.includes("--serve")) return await serve();
    const passed = args.filter((arg) => arg !== "--no-build");
    run("pnpm", ["--dir", "visual", "exec", "playwright", "test", "-c", "playwright.inspect.config.ts", ...passed]);
  } finally {
    redis?.kill();
    console.log("Total " + elapsed());
  }
}

await main();
