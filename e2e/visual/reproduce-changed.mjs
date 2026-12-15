import { spawnSync } from "node:child_process";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

function records(report) {
  if (!Array.isArray(report.suites) || !Array.isArray(report.errors) || report.errors.length || !report.stats) {
    throw new Error("Incomplete Playwright report");
  }
  const entries = [];
  function visit(suite, groups) {
    for (const spec of suite.specs ?? []) {
      for (const test of spec.tests ?? []) {
        entries.push({ file: spec.file, titles: [...groups, spec.title], test });
      }
    }
    for (const child of suite.suites ?? []) {
      visit(child, child.title ? [...groups, child.title] : groups);
    }
  }
  for (const suite of report.suites) visit(suite, []);
  const { expected, unexpected, flaky, skipped } = report.stats;
  if (
    ![expected, unexpected, flaky, skipped].every(Number.isSafeInteger) ||
    expected + unexpected + flaky + skipped !== entries.length ||
    flaky !== 0 ||
    skipped !== 0
  ) {
    throw new Error("Incomplete or ambiguous test inventory");
  }
  return entries;
}

function identity({ file, titles, test }) {
  return JSON.stringify([test.projectName, file, ...titles]);
}

function selectionLine({ file, titles, test }) {
  const parts = [test.projectName, file, ...titles];
  if (parts.some((part) => typeof part !== "string" || !part || /[\r\n›>]/.test(part))) {
    throw new Error("Unsupported test-list identity");
  }
  if (/[\[\]]/.test(test.projectName) || file.startsWith("/") || file.split("/").includes("..")) {
    throw new Error("Unsupported test-list path");
  }
  return [`[${test.projectName}]`, file, ...titles].join(" › ");
}

// A missing, malformed or ambiguous owner is not a reason to omit diagnostics.
export function selectReproduction(capture, comparison) {
  try {
    const owners = new Map();
    const identities = new Set();
    for (const entry of records(capture)) {
      const { test } = entry;
      if (test.status !== "expected" || test.results?.length !== 1 || test.results[0].status !== "passed") {
        return null;
      }
      const key = identity(entry);
      if (identities.has(key)) return null;
      identities.add(key);
      // Playwright exposes runtime annotations on the result and in the test report.
      const annotations = test.results[0].annotations ?? test.annotations ?? [];
      for (const annotation of annotations) {
        if (annotation.type !== "visual-snapshot") continue;
        const snapshot = annotation.description;
        if (typeof snapshot !== "string" || owners.has(snapshot)) return null;
        owners.set(snapshot, entry);
      }
    }
    const selected = new Map();
    let failures = 0;
    for (const entry of records(comparison)) {
      const { test, titles } = entry;
      if (test.status === "expected" && test.results?.length === 1 && test.results[0].status === "passed") continue;
      if (test.status !== "unexpected" || test.results?.length !== 1 || test.results[0].status !== "failed") {
        return null;
      }
      failures++;
      const owner = owners.get(titles.at(-1));
      if (!owner) return null;
      selected.set(identity(owner), selectionLine(owner));
    }
    if (failures === 0 || failures !== comparison.stats.unexpected) return null;
    return { identities: [...selected.keys()].sort(), lines: [...selected.values()].sort() };
  } catch {
    return null;
  }
}

export function reproducedSelection(report, selection) {
  try {
    const actual = records(report).map(identity).sort();
    return actual.length === selection.identities.length && actual.every((key, i) => key === selection.identities[i]);
  } catch {
    return false;
  }
}

function run() {
  const e2e = fileURLToPath(new URL("../", import.meta.url));
  const evidence = join(e2e, "visual-results");
  const list = join(evidence, "reproduction-test-list.txt");
  const report = join(evidence, "reproducibility-report.json");
  const read = (name) => JSON.parse(readFileSync(join(evidence, name), "utf8"));
  let selection;
  try {
    selection = selectReproduction(read("capture-report.json"), read("report.json"));
  } catch {
    selection = null;
  }
  function reproduce(args = []) {
    rmSync(report, { force: true });
    const result = spawnSync("pnpm", ["run", "visual:reproduce", "--reporter=list,json", ...args], {
      cwd: e2e,
      env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_FILE: report },
      stdio: "inherit",
    });
    return result.status ?? 1;
  }
  if (selection) {
    writeFileSync(list, selection.lines.join("\n") + "\n");
    console.log(`Reproducing ${selection.lines.length} owning visual tests.`);
    const status = reproduce(["--test-list", list]);
    try {
      if (reproducedSelection(read("reproducibility-report.json"), selection)) return status;
    } catch {
      // Fall back when selection cannot be verified against native execution.
    }
    console.warn("Selected reproduction inventory was not confirmed; running complete diagnostics.");
  } else {
    console.log("Snapshot ownership could not be established; running complete diagnostics.");
  }
  return reproduce();
}

if (import.meta.main) process.exitCode = run();
