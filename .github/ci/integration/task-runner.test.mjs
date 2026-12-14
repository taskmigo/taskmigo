import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { isTransientFailure, runCommand, runTasks, safeLine } from "./task-runner.mjs";

const node = (name, code, options = {}) => ({
  name,
  command: process.execPath,
  args: ["-e", code],
  ...options,
});
const task = (name, commands, options = {}) => ({ name, commands, timeoutMs: 5000, ...options });
const quiet = { log: () => {}, graceMs: 50, retryDelayMs: 10 };

test("streams redacted prefixed output before the command completes", async () => {
  const controller = new AbortController();
  let observed = false;
  await assert.rejects(
    runCommand(node("stream", "console.log('token123 ::error::fake'); setInterval(() => {}, 1000)"), {
      signal: controller.signal,
      secrets: ["token123"],
      graceMs: 50,
      log(line) {
        observed = true;
        assert.equal(line, "*** : :error: :fake");
        controller.abort(new Error("observed live output"));
      },
    }),
    /observed live output/,
  );
  assert.equal(observed, true);
  assert.equal(safeLine("##[error]bad"), "# #[error]bad");
});

test("honors dependencies and reports timings without serializing independent tasks", async () => {
  const events = [];
  const result = await runTasks(
    [
      task("cluster", [node("start", "setTimeout(() => {}, 150)")]),
      task("build", [node("build", "setTimeout(() => {}, 100)")]),
      task("services", [node("prepare", "")], { after: "cluster" }),
    ],
    { ...quiet, log: (line) => events.push(line) },
  );
  assert.equal(result.success, true);
  assert.ok(
    events.indexOf(events.find((line) => line.startsWith("[build] START"))) <
      events.indexOf(events.find((line) => line.startsWith("[cluster] PASSED"))),
  );
  assert.ok(
    events.indexOf(events.find((line) => line.startsWith("[services] START"))) >
      events.indexOf(events.find((line) => line.startsWith("[cluster] PASSED"))),
  );
  assert.ok(result.tasks.every((row) => row.status === "passed" && row.seconds > 0));
});

test("failure cancels a running sibling and prevents dependent work", async () => {
  const result = await runTasks(
    [
      task("cluster", [node("start", "setInterval(() => {}, 1000)")]),
      task("build", [node("build", "process.exit(7)")]),
      task("services", [node("prepare", "process.exit(99)")], { after: "cluster" }),
    ],
    quiet,
  );
  assert.equal(result.success, false);
  assert.match(result.failure, /build:.*failed \(7\)/);
  assert.deepEqual(
    result.tasks.map((row) => row.status),
    ["cancelled", "failed", "skipped"],
  );
  assert.equal(result.tasks[2].attempts, 0);
});

test("task timeout and global timeout terminate hanging commands", async () => {
  const hanging = node("hang", "process.on('SIGTERM', () => {}); setInterval(() => {}, 1000)");
  const result = await runTasks([task("hang", [hanging], { timeoutMs: 200 })], quiet);
  assert.equal(result.tasks[0].status, "timed out");
  assert.match(result.failure, /deadline exceeded/);
  const overall = await runTasks([task("hang", [hanging])], { ...quiet, overallTimeoutMs: 200 });
  assert.equal(overall.tasks[0].status, "cancelled");
  assert.match(overall.failure, /Preparation deadline exceeded/);
});

test("external cancellation prevents further commands", async () => {
  const controller = new AbortController();
  const result = await runTasks(
    [
      task("hang", [
        node("hang", "console.log('ready'); setInterval(() => {}, 1000)"),
        node("never", "process.exit(99)"),
      ]),
    ],
    {
      ...quiet,
      signal: controller.signal,
      log(line) {
        if (line.endsWith("ready")) controller.abort(new Error("runner cancelled"));
      },
    },
  );
  assert.equal(result.success, false);
  assert.equal(result.tasks[0].attempts, 1);
  assert.match(result.failure, /runner cancelled/);
});

test("retries only explicitly retryable transient failures, at most twice", async () => {
  const dir = await mkdtemp(join(tmpdir(), "taskmigo-retry-"));
  try {
    const marker = join(dir, "attempts");
    const code =
      "const fs = require('node:fs'); fs.appendFileSync(" +
      JSON.stringify(marker) +
      ", 'x'); console.error('HTTP 503 Service Unavailable'); process.exit(1)";
    const result = await runTasks([task("fetch", [node("fetch", code, { retry: true })])], quiet);
    assert.equal(result.success, false);
    assert.equal(await readFile(marker, "utf8"), "xxx");
    assert.equal(result.tasks[0].attempts, 3);
    const deterministic = await runTasks(
      [
        task("build", [
          node("build", "console.error('HTTP 503; Compilation failed'); process.exit(1)", { retry: true }),
        ]),
      ],
      quiet,
    );
    assert.equal(deterministic.tasks[0].attempts, 1);
    const testFailure = await runTasks(
      [task("test", [node("test", "console.error('HTTP 503'); process.exit(1)")])],
      quiet,
    );
    assert.equal(testFailure.tasks[0].attempts, 1);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("transient classification rejects deterministic failures", () => {
  for (const error of [
    "status code: 429",
    "HTTP 502",
    "503 Service Unavailable",
    "HTTP 504",
    "ERR_PNPM_FETCH_429",
    "ETIMEDOUT",
  ]) {
    assert.equal(isTransientFailure(error), true, error);
  }
  for (const error of [
    "HTTP 401",
    "HTTP 403",
    "exit code 1",
    "Compilation failed HTTP 503",
    "ERR_PNPM_OUTDATED_LOCKFILE",
  ]) {
    assert.equal(isTransientFailure(error), false, error);
  }
});
