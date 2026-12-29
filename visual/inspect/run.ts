/**
 * Runs the scenarios of a review in `results/inspect/` against the real application and the mock backend.
 * `--no-build` reuses the last build; the other arguments go to Playwright.
 */
import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { connect } from "node:net";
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
  let redis: ChildProcess | undefined;
  if (!(await listening(6379))) {
    redis = spawn("redis-server", ["--save", "", "--appendonly", "no", "--bind", "127.0.0.1"], { stdio: "ignore" });
    redis.on("error", () => {});
    // Playwright blocks this process, so a missing Redis has to be reported before it starts.
    for (let attempt = 0; attempt < 50 && !(await listening(6379)); attempt++)
      await new Promise((resolve) => setTimeout(resolve, 100));
    if (!(await listening(6379))) {
      redis.kill();
      console.error("Redis does not listen on port 6379, and redis-server did not start.");
      process.exitCode = 1;
      return;
    }
  }
  try {
    const passed = args.filter((arg) => arg !== "--no-build");
    run("pnpm", ["--dir", "visual", "exec", "playwright", "test", "-c", "playwright.inspect.config.ts", ...passed]);
  } finally {
    redis?.kill();
    console.log("Total " + elapsed());
  }
}

await main();
