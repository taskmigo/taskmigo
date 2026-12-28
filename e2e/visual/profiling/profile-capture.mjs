import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { availableParallelism, freemem, totalmem } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const output = join(root, "e2e", "visual-results", "capture-resources.json");
const cgroup = "/sys/fs/cgroup";

function readCounter(name) {
  try {
    return readFileSync(join(cgroup, name), "utf8").trim();
  } catch {
    return undefined;
  }
}

function fields(name) {
  const raw = readCounter(name);
  if (raw === undefined) return undefined;
  return Object.fromEntries(
    raw.split("\n").map((line) => {
      const [key, value] = line.split(/\s+/);
      return [key, Number(value)];
    }),
  );
}

function numeric(name) {
  const raw = readCounter(name);
  return raw === undefined || raw === "max" ? undefined : Number(raw);
}

const started = performance.now();
const samples = [];
const limits = {
  availableParallelism: availableParallelism(),
  hostMemoryBytes: totalmem(),
  cpuMax: readCounter("cpu.max"),
  memoryMax: readCounter("memory.max"),
  cpuSet: readCounter("cpuset.cpus.effective"),
};
function sample() {
  samples.push({
    elapsedMs: Math.round(performance.now() - started),
    cpu: fields("cpu.stat"),
    memoryBytes: numeric("memory.current"),
    memoryEvents: fields("memory.events"),
    hostFreeMemoryBytes: freemem(),
    pressure: {
      cpu: readCounter("cpu.pressure"),
      memory: readCounter("memory.pressure"),
      io: readCounter("io.pressure"),
    },
  });
}

function delta(first, last, key) {
  return typeof first?.[key] === "number" && typeof last?.[key] === "number" ? last[key] - first[key] : undefined;
}

sample();
const timer = setInterval(sample, 1000);
timer.unref();

// A shard leaves a blob, which combine-captures.mjs merges into the report of the whole capture.
const shard = process.env.VISUAL_SHARD;
const child = spawn(
  "pnpm",
  [
    "--dir",
    "e2e",
    "run",
    "visual:capture",
    "--quiet",
    `--reporter=failures,${shard ? "blob" : "json"},./visual/profiling/profile-reporter.mjs`,
    ...(shard ? ["--shard=" + shard] : []),
  ],
  {
    cwd: root,
    env: { ...process.env, VISUAL_PROFILE_STARTED_AT: String(Date.now()) },
    stdio: "inherit",
  },
);
const result = await new Promise((resolve) => {
  child.once("error", (error) => {
    console.error("Cannot start visual capture:", error.message);
    resolve({ code: 1 });
  });
  child.once("close", (code, signal) => resolve({ code, signal }));
});
clearInterval(timer);
sample();

const first = samples[0];
const last = samples.at(-1);
const elapsedMs = last.elapsedMs - first.elapsedMs;
const cpuUsageMicros = delta(first.cpu, last.cpu, "usage_usec");
const observedMemory = samples.map((entry) => entry.memoryBytes).filter(Number.isFinite);
const summary = {
  elapsedMs,
  samples: samples.length,
  effectiveCpuCores: cpuUsageMicros === undefined || elapsedMs === 0 ? undefined : cpuUsageMicros / elapsedMs / 1000,
  throttledPeriods: delta(first.cpu, last.cpu, "nr_throttled"),
  cpuPeriods: delta(first.cpu, last.cpu, "nr_periods"),
  throttledMicros: delta(first.cpu, last.cpu, "throttled_usec"),
  peakObservedMemoryBytes: observedMemory.length ? Math.max(...observedMemory) : undefined,
  oomKills: delta(first.memoryEvents, last.memoryEvents, "oom_kill"),
  captureExitCode: result.code,
  captureSignal: result.signal,
};

try {
  mkdirSync(join(root, "e2e", "visual-results"), { recursive: true });
  writeFileSync(output, JSON.stringify({ scope: "container cgroup v2 root", limits, summary, samples }, undefined, 2));
  console.log("Visual capture resources:", JSON.stringify({ limits, summary }));
} catch (error) {
  console.warn("Unable to save visual capture resource evidence:", error.message);
}

process.exitCode = result.code ?? 1;
