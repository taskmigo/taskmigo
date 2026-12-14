import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { setTimeout as delay } from "node:timers/promises";

const maxTail = 64 * 1024;

export function safeLine(line, secrets = []) {
  let text = line.replace(/[\x00-\x08\x0b-\x1f\x7f]/g, "");
  for (const secret of secrets) {
    if (secret) text = text.replaceAll(secret, "***");
  }
  // Child output is data, never a GitHub Actions workflow command.
  return text.replaceAll("::", ": :").replaceAll("##[", "# #[");
}

export function isTransientFailure(tail) {
  if (
    /compilation (?:error|failed)|there are test failures|tests? failed|error TS\d+|ERR_PNPM_OUTDATED_LOCKFILE|unauthorized|forbidden|authentication failed/i.test(
      tail,
    )
  ) {
    return false;
  }
  return /(?:HTTP(?:\/[\d.]+)?|status(?: code)?|response|returned|received|error:)\s*[:=]?\s*(?:429|502|503|504)\b|\b(?:429 Too Many Requests|502 Bad Gateway|503 Service Unavailable|504 Gateway Timeout|ETIMEDOUT|ECONNRESET)\b|ERR_PNPM_FETCH_(?:429|502|503|504)\b/i.test(
    tail,
  );
}

// Linux CI: each command owns a process group, including shell grandchildren.
// A timeout or sibling failure sends TERM, then KILL after a bounded grace period.
export function runCommand(command, { signal, log, secrets = [], graceMs = 2000 }) {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const child = spawn(command.command, command.args, {
      cwd: command.cwd,
      env: command.env,
      detached: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    let tail = "";
    let settled = false;
    let stopping = false;
    let forceTimer;
    const readers = [child.stdout, child.stderr].map((stream) => {
      const reader = createInterface({ input: stream, crlfDelay: Infinity });
      reader.on("line", (line) => {
        const text = safeLine(line, secrets);
        tail = (tail + text + "\n").slice(-maxTail);
        log(text);
      });
      return reader;
    });

    function finish(error, result) {
      if (settled) return;
      settled = true;
      clearTimeout(forceTimer);
      signal.removeEventListener("abort", stop);
      for (const reader of readers) reader.close();
      if (error) reject(error);
      else resolve(result);
    }

    function killGroup(name) {
      if (!child.pid) return;
      try {
        process.kill(-child.pid, name);
      } catch (error) {
        if (error.code !== "ESRCH") log("Process-group " + name + " failed: " + error.code);
      }
    }

    function stop() {
      if (settled || stopping) return;
      stopping = true;
      killGroup("SIGTERM");
      forceTimer = setTimeout(() => {
        killGroup("SIGKILL");
        child.stdout.destroy();
        child.stderr.destroy();
        child.unref();
        finish(signal.reason ?? new Error("Command cancelled"));
      }, graceMs);
    }

    child.once("error", (error) => {
      if (!stopping) finish(error);
    });
    child.once("close", (code, exitSignal) => {
      if (!stopping) finish(undefined, { code, exitSignal, tail });
    });
    signal.addEventListener("abort", stop, { once: true });
    if (signal.aborted) stop();
  });
}

export async function runTasks(
  tasks,
  {
    log = console.log,
    signal,
    secrets = [],
    overallTimeoutMs = 20 * 60_000,
    heartbeatMs = 30_000,
    retryDelayMs = 5000,
    graceMs = 2000,
  } = {},
) {
  const start = performance.now();
  const elapsed = () => (performance.now() - start) / 1000;
  const controller = new AbortController();
  const shared = signal ? AbortSignal.any([signal, controller.signal]) : controller.signal;
  const states = tasks.map((task) => ({ name: task.name, status: "waiting", startedAt: 0, seconds: 0, attempts: 0 }));
  const promises = new Map();
  const overall = setTimeout(() => controller.abort(new Error("Preparation deadline exceeded")), overallTimeoutMs);
  const heartbeat = setInterval(() => {
    for (const row of states.filter((state) => state.status === "running")) {
      log("[" + row.name + "] RUNNING " + (elapsed() - row.startedAt).toFixed(1) + "s", "running");
    }
  }, heartbeatMs);
  let failure;

  async function execute(task, row) {
    if (task.after) {
      const dependency = await promises.get(task.after);
      if (!dependency) {
        row.status = "skipped";
        log("[" + row.name + "] SKIPPED (dependency did not succeed)", "skipped");
        return false;
      }
    }
    if (shared.aborted) {
      row.status = "cancelled";
      return false;
    }
    row.startedAt = elapsed();
    row.status = "running";
    log("[" + row.name + "] START +" + row.startedAt.toFixed(1) + "s", "start");
    const deadline = new AbortController();
    const taskSignal = AbortSignal.any([shared, deadline.signal]);
    const timeout = setTimeout(() => deadline.abort(new Error(task.name + " deadline exceeded")), task.timeoutMs);

    try {
      for (const command of task.commands) {
        for (let attempt = 1; ; attempt++) {
          taskSignal.throwIfAborted();
          row.attempts++;
          const label = "[" + row.name + " / " + command.name + " #" + attempt + "] ";
          log(label + "START", "start");
          const result = await runCommand(command, {
            signal: taskSignal,
            log: (line) => log(label + line, "output"),
            secrets,
            graceMs,
          });
          if (result.code === 0) break;
          if (attempt > 2 || !command.retry || !isTransientFailure(result.tail)) {
            throw new Error(command.name + " failed (" + (result.code ?? result.exitSignal) + ")");
          }
          const wait = retryDelayMs * 2 ** (attempt - 1);
          log(label + "RETRY transient dependency failure in " + wait + "ms", "retry");
          await delay(wait, undefined, { signal: taskSignal });
        }
      }
      row.status = "passed";
      return true;
    } catch (error) {
      row.status = shared.aborted ? "cancelled" : deadline.signal.aborted ? "timed out" : "failed";
      if (!shared.aborted) {
        failure = task.name + ": " + safeLine(String(deadline.signal.reason ?? error), secrets);
        controller.abort(new Error(failure));
      }
      return false;
    } finally {
      clearTimeout(timeout);
      row.seconds = elapsed() - row.startedAt;
      log("[" + row.name + "] " + row.status.toUpperCase() + " " + row.seconds.toFixed(1) + "s", row.status);
    }
  }

  try {
    for (const [index, task] of tasks.entries()) {
      promises.set(task.name, execute(task, states[index]));
    }
    await Promise.all(promises.values());
    const success = states.every((row) => row.status === "passed");
    return {
      success,
      failure: success ? undefined : (failure ?? safeLine(String(shared.reason ?? "Preparation incomplete"), secrets)),
      seconds: elapsed(),
      tasks: states,
    };
  } finally {
    clearInterval(heartbeat);
    clearTimeout(overall);
  }
}
