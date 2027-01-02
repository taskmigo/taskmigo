import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { caseEvidence, requirementCoverage, revision } from "./cases/evidence.mjs";
import { testKey } from "./test-report/results.mjs";

const item = { id: "A-TC-0001", layer: "unit", requirements: ["A-FR-0001"], fingerprint: "current1" };
const catalogue = { cases: [item] };
const reference = "A-TC-0001:current1";

/** Native discovery of one test per name, in Vitest unless the name starts with `junit`. */
const discoveryOf =
  (declared, { complete = true, names = ["one"], rows = {} } = {}) =>
  async (root, sources) =>
    sources.map((source) => ({
      source,
      complete,
      ...(complete ? {} : { problem: "did not list" }),
      tagged: names
        .filter((name) => (name.startsWith("junit") ? "junit" : "vitest") === source)
        // The rows of a parameterized test are several names of one file and line.
        .flatMap((name) =>
          (rows[name] ?? [name]).map((row) => ({
            name: row,
            file: `${name}.unit.test.ts`,
            line: 1,
            references: declared,
          })),
        ),
    }));

const key = (name, source = "vitest") => testKey(source, name);

const ran = (status, extra = {}) => ({
  reference,
  source: "vitest",
  test: key("one"),
  run: "r1",
  status,
  start: 1,
  ...extra,
});

const current = { head: "a".repeat(40), dirty: false };
const results = (executions, extra = {}) => ({ sha: current.head, gaps: [], executions, ...extra });

async function evidenceOf(options = {}, discovery = {}) {
  const discover = discoveryOf(discovery.declared ?? [reference], discovery);
  const [entry] = await caseEvidence(catalogue, "/r", [item.id], { discover, current, ...options });
  return entry;
}

const stateOf = async (executions, extra, discovery) =>
  (await evidenceOf({ results: results(executions, extra) }, discovery)).state;

test("without results a case is missing, outdated or implemented, never passing", async () => {
  assert.equal((await evidenceOf({}, { declared: [] })).state, "Missing");
  assert.equal((await evidenceOf({}, { declared: ["A-TC-0001:oldprint"] })).state, "Outdated");
  assert.equal((await evidenceOf({})).state, "Implemented");
  assert.equal((await evidenceOf({}, { declared: [], complete: false })).state, "Insufficient evidence");
});

test("execution states of the tested revision", async () => {
  assert.equal(await stateOf([ran("passed")]), "Passed");
  assert.equal(await stateOf([ran("failed")]), "Failed");
  assert.equal(await stateOf([ran("broken")]), "Failed");
  assert.equal(await stateOf([ran("skipped")]), "Skipped");
  assert.equal(await stateOf([ran("unknown")]), "Insufficient evidence");
  assert.equal(await stateOf([]), "Not executed");
});

test("a pass after a retry is flaky, and the last attempt decides", async () => {
  const flaky = await evidenceOf({ results: results([ran("passed", { start: 2 }), ran("failed")]) });
  assert.equal(flaky.state, "Passed");
  assert.equal(flaky.flaky, true);
  assert.equal(await stateOf([ran("passed"), ran("failed", { start: 2 })]), "Failed");
});

test("results of another revision, a changed checkout or another version of the case never count", async () => {
  assert.equal(await stateOf([ran("passed")], { sha: "b".repeat(40) }), "Insufficient evidence");
  const changed = await evidenceOf({ results: results([ran("passed")]), current: { ...current, dirty: true } });
  assert.equal(changed.state, "Insufficient evidence");
  assert.equal(await stateOf([ran("passed", { reference: "A-TC-0001:oldprint" })]), "Insufficient evidence");
});

test("a source that did not finish, or an implementation without a result, is not a pass", async () => {
  const gaps = [{ source: "vitest", variant: "unit", reason: "Job cancelled" }];
  assert.equal(await stateOf([ran("passed")], { gaps }), "Insufficient evidence");
  assert.equal(await stateOf([ran("passed")], {}, { names: ["one", "two"] }), "Insufficient evidence");
  // A JUnit implementation does not pass on a Vitest result.
  assert.equal(await stateOf([ran("passed")], {}, { names: ["one", "junit"] }), "Insufficient evidence");
  assert.equal(
    await stateOf([ran("passed"), ran("passed", { test: key("two"), run: "r2" })], {}, { names: ["one", "two"] }),
    "Passed",
  );
  const both = [ran("passed"), ran("passed", { source: "junit", test: key("junit", "junit"), run: "r2" })];
  assert.equal(await stateOf(both, {}, { names: ["one", "junit"] }), "Passed");
});

test("the rows of a parameterized test do not stand in for another implementation", async () => {
  const shape = { names: ["each", "other"], rows: { each: ["row 1", "row 2", "row 3"] } };
  const rows = shape.rows.each.map((row) => ran("passed", { test: key(row), run: row }));
  assert.equal(await stateOf(rows, {}, shape), "Insufficient evidence");
  assert.equal(await stateOf([...rows, ran("passed", { test: key("other"), run: "o" })], {}, shape), "Passed");
  assert.equal(await stateOf(rows.slice(1), {}, { names: ["each"], rows: shape.rows }), "Insufficient evidence");
});

test("an implementation that only skipped is not covered by another that passed", async () => {
  const executions = [ran("passed"), ran("skipped", { test: key("two"), run: "r2" })];
  assert.equal(await stateOf(executions, {}, { names: ["one", "two"] }), "Skipped");
});

test("Quality Control records the pull request head, which the results of its merge commit name", async () => {
  const merged = results([ran("passed")], { headSha: "c".repeat(40) });
  const qc = { sha: "c".repeat(40), verified: [reference] };
  const ofMerge = { ...current, parents: ["d".repeat(40), "c".repeat(40)] };
  assert.equal((await evidenceOf({ results: merged, qc, current: ofMerge })).state, "QC-verified");
  // A head that the tested commit does not merge is not the one that the results ran.
  assert.equal((await evidenceOf({ results: merged, qc })).qc, "outdated");
  assert.equal((await evidenceOf({ results: results([ran("passed")]), qc })).qc, "outdated");
});

test("the evidence files themselves do not make the checkout look changed", (context) => {
  const root = mkdtempSync(join(tmpdir(), "revision-"));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  const git = (...args) => execFileSync("git", args, { cwd: root, stdio: "pipe" });
  git("init", "--quiet");
  copyFileSync(new URL("../.gitignore", import.meta.url), join(root, ".gitignore"));
  git("add", ".gitignore");
  git("-c", "user.name=t", "-c", "user.email=t@example.test", "commit", "--quiet", "-m", "base");
  writeFileSync(join(root, "allure-evidence.json"), "{}");
  writeFileSync(join(root, "qc-verified.json"), "{}");
  assert.equal(revision(root).dirty, false);
  writeFileSync(join(root, "new.test.ts"), "");
  assert.equal(revision(root).dirty, true);
});

test("two implementations with one name cannot prove each other", async () => {
  const discover = async (root, sources) =>
    sources.map((source) => ({
      source,
      complete: true,
      tagged:
        source === "vitest"
          ? ["a", "b"].map((file) => ({ name: "one", file: `${file}.unit.test.ts`, line: 1, references: [reference] }))
          : [],
    }));
  const [entry] = await caseEvidence(catalogue, "/r", [item.id], {
    discover,
    current,
    results: results([ran("passed")]),
  });
  assert.equal(entry.state, "Insufficient evidence");
});

test("a Quality Control record does not verify a checkout with changes", async () => {
  const qc = { sha: current.head, verified: [reference] };
  const changed = await evidenceOf({ results: results([ran("passed")]), qc, current: { ...current, dirty: true } });
  assert.equal(changed.qc, "outdated");
});

test("a runner that was not listed leaves the evidence insufficient", async () => {
  const limited = await evidenceOf({ results: results([ran("passed")]), requested: ["vitest"] });
  assert.deepEqual([limited.state, limited.discovery], ["Insufficient evidence", "incomplete"]);
});

test("Quality Control verification is its own dimension, for one revision and version", async () => {
  const passed = results([ran("passed")]);
  const qc = { sha: current.head, verified: [reference] };
  assert.equal((await evidenceOf({ results: passed, qc })).state, "QC-verified");
  const stale = await evidenceOf({ results: passed, qc: { ...qc, sha: "b".repeat(40) } });
  assert.deepEqual([stale.state, stale.qc], ["Passed", "outdated"]);
  const failed = await evidenceOf({ results: results([ran("failed")]), qc });
  assert.deepEqual([failed.state, failed.qc], ["Failed", "verified"]);
});

test("requirement coverage counts the states of its cases", () => {
  const entries = [
    { requirements: ["A-FR-0001"], state: "Passed" },
    { requirements: ["A-FR-0001"], state: "Missing" },
    { requirements: ["A-FR-0002"], state: "Passed" },
  ];
  assert.deepEqual(requirementCoverage(entries, ["A-FR-0001"]), [
    { requirement: "A-FR-0001", cases: 2, states: { Passed: 1, Missing: 1 } },
  ]);
});
