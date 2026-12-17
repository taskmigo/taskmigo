import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function group(reports, mode) {
  const groups = new Map();
  const revisions = new Set();
  const signatures = new Set();
  for (const report of reports) {
    if (
      report.schemaVersion !== 2 ||
      !report.success ||
      !report.revision ||
      !report.harness ||
      !report.browser ||
      !report.viewport ||
      !report.scenario ||
      !Number.isInteger(report.repeat) ||
      report.mode !== mode ||
      !report.steps.length
    ) {
      throw new Error("Incomplete or incompatible benchmark report");
    }
    const signature = JSON.stringify([report.harness, report.browser, report.viewport]);
    revisions.add(report.revision);
    signatures.add(signature);
    for (const step of report.steps) {
      if (!Number.isFinite(step.elapsedMs) || step.elapsedMs <= 0) throw new Error("Invalid timing sample");
      const key = JSON.stringify([report.scenario, step.name]);
      const entry = groups.get(key) ?? { signature, revision: report.revision, samples: new Map() };
      if (entry.signature !== signature || entry.revision !== report.revision || entry.samples.has(report.repeat)) {
        throw new Error("Inconsistent or duplicate sample: " + key);
      }
      entry.samples.set(report.repeat, step.elapsedMs);
      groups.set(key, entry);
    }
  }
  if (!groups.size) throw new Error("No benchmark reports");
  if (revisions.size !== 1 || signatures.size !== 1) {
    throw new Error("Mixed revisions or environments in one sample set");
  }
  return groups;
}

export function compareProfiles(baseReports, headReports, options = {}) {
  const { baseMode = "benchmark", headMode = "benchmark" } = options;
  const base = group(baseReports, baseMode);
  const head = group(headReports, headMode);
  if (base.size !== head.size) throw new Error("Scenario inventories differ");
  const rows = [];
  for (const [key, before] of base) {
    const after = head.get(key);
    if (!after || before.signature !== after.signature) throw new Error("Incompatible scenario: " + key);
    if (baseMode !== headMode && before.revision !== after.revision) {
      throw new Error("Instrumentation comparison requires the same revision");
    }
    const repeats = [...before.samples.keys()].sort((a, b) => a - b);
    if (
      repeats.length < 4 ||
      repeats.some((value, index) => value !== index) ||
      after.samples.size !== repeats.length
    ) {
      throw new Error("Incomplete repetitions: " + key);
    }
    if (repeats.some((repeat) => !after.samples.has(repeat))) throw new Error("Repetition mismatch: " + key);
    const baseMs = repeats.slice(1).map((repeat) => before.samples.get(repeat));
    const headMs = repeats.slice(1).map((repeat) => after.samples.get(repeat));
    const baseMedianMs = median(baseMs);
    const headMedianMs = median(headMs);
    const [scenario, step] = JSON.parse(key);
    rows.push({
      scenario,
      step,
      baseRevision: before.revision,
      headRevision: after.revision,
      baseMs,
      headMs,
      baseMedianMs,
      headMedianMs,
      deltaPercent: ((headMedianMs - baseMedianMs) / baseMedianMs) * 100,
    });
  }
  return {
    schemaVersion: 1,
    baseMode,
    headMode,
    metric: "Playwright action + assertion + settling",
    warmupExcluded: true,
    limitations: "Ordered samples on one runner; not INP or a statistical regression gate.",
    rows,
  };
}

function readReports(directory) {
  return readdirSync(directory, { recursive: true })
    .filter((path) => path.endsWith("render-profile.json"))
    .map((path) => JSON.parse(readFileSync(join(directory, path), "utf8")));
}

function markdown(report, heading) {
  return [
    "## " + heading,
    "",
    report.limitations,
    "",
    "| Scenario | Step | Before median ms | After median ms | Delta |",
    "|---|---|---:|---:|---:|",
    ...report.rows.map(
      (row) =>
        `| ${row.scenario} | ${row.step} | ${row.baseMedianMs.toFixed(1)} | ${row.headMedianMs.toFixed(1)} | ${row.deltaPercent.toFixed(1)}% |`,
    ),
    "",
  ].join("\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const root = process.argv[2];
  const head = (mode) => readReports(join(root, "head", mode));
  const report = compareProfiles(readReports(join(root, "base", "benchmark")), head("benchmark"));
  const control = head("dev-control");
  const native = compareProfiles(control, head("diagnostic"), {
    baseMode: "dev-control",
    headMode: "diagnostic",
  });
  const scan = compareProfiles(control, head("scan"), {
    baseMode: "dev-control",
    headMode: "scan",
  });
  writeFileSync(join(root, "comparison.json"), JSON.stringify(report, null, 2) + "\n");
  writeFileSync(join(root, "overhead.json"), JSON.stringify({ native, scan }, null, 2) + "\n");
  const lines = [
    markdown(report, "Exploratory base/head production timings"),
    markdown(native, "Native capture versus development control"),
    markdown(scan, "React Scan Lite versus development control"),
  ].join("\n");
  writeFileSync(join(root, "comparison.md"), lines);
}
