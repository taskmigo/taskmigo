import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";

import { canonicalSpecification, fingerprint, parseCases } from "../.github/policy/test-cases.mjs";

import { findTests, impact, listCases, runCases, showCase } from "./cases/cases.mjs";

const item = (overrides) => ({
  id: "TICKETS-TC-0001",
  title: "A key preserves case.",
  layer: "unit",
  risk: "high",
  requirements: ["TICKET-FIELD-FR-0004"],
  features: ["tickets"],
  automated: true,
  smoke: false,
  rule: "Fields",
  file: "testing/cases/tickets.feature",
  line: 7,
  fingerprint: "aaaaaaaa",
  scenario: undefined,
  ...overrides,
});
const catalogue = { cases: [item(), item({ id: "TICKETS-TC-0002", layer: "e2e", automated: false })] };

const listed = (references, overrides) => ({
  name: "a › b",
  file: "client/packages/a/src/a.unit.test.ts",
  line: 3,
  features: ["tickets"],
  references,
  ...overrides,
});
const discovery =
  (tests, complete = true) =>
  (_, requested) =>
    requested.map((source) => ({
      source,
      complete,
      ...(complete ? {} : { problem: "did not load" }),
      tagged: source === "vitest" ? tests : [],
    }));

test("filters combine and the limit keeps the total", () => {
  assert.deepEqual(
    listCases(catalogue, { feature: "tickets", status: "missing" }).cases.map(({ id }) => id),
    ["TICKETS-TC-0002"],
  );
  assert.equal(listCases(catalogue, { limit: 1 }).total, 2);
  assert.equal(listCases(catalogue, { requirement: "GENERAL-AC-0001" }).total, 0);
  assert.equal(showCase(catalogue, "TICKETS-TC-0001").reference, "testcase:TICKETS-TC-0001:aaaaaaaa");
  assert.throws(() => showCase(catalogue, "TICKETS-TC-9999"), /not an active Test Case/);
});

test("rows of one declaration are one test, and a stale fingerprint is outdated", async () => {
  const rows = [listed(["TICKETS-TC-0001:aaaaaaaa"]), listed(["TICKETS-TC-0001:aaaaaaaa"], { name: "a › c" })];
  const [current] = await findTests(catalogue, ".", ["TICKETS-TC-0001"], { discover: discovery(rows) });
  assert.equal(current.state, "implemented");
  assert.deepEqual(
    current.tests.map(({ invocations }) => invocations),
    [2],
  );
  const stale = discovery([listed(["TICKETS-TC-0001:bbbbbbbb"])]);
  const [outdated] = await findTests(catalogue, ".", ["TICKETS-TC-0001"], { discover: stale });
  assert.equal(outdated.state, "outdated");
});

test("missing is judged only when discovery of the layer is complete", async () => {
  const [missing] = await findTests(catalogue, ".", ["TICKETS-TC-0001"], { discover: discovery([]) });
  assert.equal(missing.state, "missing");
  const [unknown] = await findTests(catalogue, ".", ["TICKETS-TC-0001"], { discover: discovery([], false) });
  assert.equal(unknown.state, "incomplete-discovery");
  const [limited] = await findTests(catalogue, ".", ["TICKETS-TC-0001"], {
    discover: discovery([]),
    requested: ["vitest"],
  });
  assert.equal(limited.state, "incomplete-discovery");
});

test("a run that executes nothing does not pass, whatever the exit code", async () => {
  const discover = discovery([listed(["TICKETS-TC-0001:aaaaaaaa"])]);
  const report = (passed) => (command) => {
    const output = command.args.find((value) => value.startsWith("--outputFile.json=")).split("=")[1];
    writeFileSync(output, JSON.stringify({ numPassedTests: passed, numFailedTests: 0 }));
    return 0;
  };
  const [none] = await runCases(catalogue, ".", ["TICKETS-TC-0001"], { discover, spawn: report(0) });
  assert.equal(none.outcome, "not-executed");
  const [one] = await runCases(catalogue, ".", ["TICKETS-TC-0001"], { discover, spawn: report(1) });
  assert.equal(one.outcome, "passed");
  const [unimplemented] = await runCases(catalogue, ".", ["TICKETS-TC-0001"], {
    discover: discovery([]),
    spawn: report(1),
  });
  assert.equal(unimplemented.outcome, "not-executed");
});

test("impact separates confirmed cases from features that are only near", async (context) => {
  const root = mkdtempSync(join(tmpdir(), "impact-"));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  const write = (path, text) => {
    mkdirSync(join(root, dirname(path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  const git = (...args) =>
    execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], {
      cwd: root,
      encoding: "utf8",
    });
  write("docs/product/tickets.md", "- **TICKET-FIELD-FR-0004:** A key.\n");
  const unchanged = [
    "Feature: x",
    "",
    "  Rule: Fields",
    "",
    "    @feature/tickets @TICKET-FIELD-FR-0004 @unit @high",
    "    Scenario: TICKETS-TC-0003: A key stays unique.",
    "      Then the key is unique",
    "",
  ].join("\n");
  write("testing/cases/tickets.feature", unchanged);
  write("client/packages/a/src/a.ts", "export {};\n");
  git("init", "-q");
  git("add", "-A");
  git("commit", "-qm", "base");
  const base = git("rev-parse", "HEAD").trim();
  write("client/packages/a/src/a.ts", "export const a = 1;\n");
  write("other.txt", "x\n");

  const near = listed([], { features: ["tickets"] });
  const old = parseCases("testing/cases/tickets.feature", unchanged).cases[0];
  const kept = item({ id: old.id, fingerprint: fingerprint(canonicalSpecification(old)) });
  const withKept = { cases: [...catalogue.cases, kept] };
  const found = await impact(withKept, root, base, { discover: discovery([near]), requested: ["vitest"] });
  // Two cases are not in the base catalogue, so they count as changed. The third is only near.
  assert.deepEqual(
    found.confirmed.map(({ id }) => id),
    ["TICKETS-TC-0001", "TICKETS-TC-0002"],
  );
  assert.deepEqual(
    found.inferred.map(({ feature, cases }) => [feature, cases]),
    [["tickets", 1]],
  );
  assert.deepEqual(found.unexplained, ["other.txt"]);
});

test("impact attributes the body of a requirement and a deleted test to their cases", async (context) => {
  const root = mkdtempSync(join(tmpdir(), "impact-"));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  const write = (path, text) => {
    mkdirSync(join(root, dirname(path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  const git = (...args) =>
    execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], {
      cwd: root,
      encoding: "utf8",
    });
  const spec = (body) =>
    `# Tickets\n\n### TICKET-FIELD-FR-0004 — Keys\n\n${body}\n\n#### Limits\n\nUp to 200.\n\n## Notes\n\nNone.\n`;
  write("docs/product/tickets.md", spec("A key preserves case."));
  write("docs/product/other.md", "# Other\n\nText.\n");
  write("client/packages/a/src/b.unit.test.ts", 'test("x", { tags: ["testcase:TICKETS-TC-0002:aaaaaaaa"] });\n');
  git("init", "-q");
  git("add", "-A");
  git("commit", "-qm", "base");
  const base = git("rev-parse", "HEAD").trim();
  write("docs/product/tickets.md", spec("A key ignores case."));
  write("docs/product/other.md", "# Other\n\nOther text.\n");
  rmSync(join(root, "client/packages/a/src/b.unit.test.ts"));

  const found = await impact(catalogue, root, base, { discover: discovery([]), requested: ["vitest"] });
  const reasons = Object.fromEntries(found.confirmed.map(({ id, reasons }) => [id, reasons]));
  assert.ok(reasons["TICKETS-TC-0001"].includes("TICKET-FIELD-FR-0004 changed"));
  assert.ok(reasons["TICKETS-TC-0002"].includes("client/packages/a/src/b.unit.test.ts deleted"));
  // No requirement holds the changed text of that file, so nothing explains it.
  assert.deepEqual(found.unexplained, ["docs/product/other.md"]);
});
test("a runner that was not listed keeps a run from passing", async () => {
  const discover = (_, requested) =>
    requested.map((source) => ({
      source,
      complete: source !== "junit",
      ...(source === "junit" ? { problem: "did not load" } : {}),
      tagged: source === "vitest" ? [listed(["TICKETS-TC-0001:aaaaaaaa"])] : [],
    }));
  const spawn = (command) => {
    const output = command.args.find((value) => value.startsWith("--outputFile.json=")).split("=")[1];
    writeFileSync(output, JSON.stringify({ numPassedTests: 1, numFailedTests: 0 }));
    return 0;
  };
  const [found] = await runCases(catalogue, ".", ["TICKETS-TC-0001"], { discover, spawn });
  assert.equal(found.outcome, "incomplete");
  assert.deepEqual(found.problems, [{ source: "junit", problem: "did not load" }]);
});

test("impact leaves no changed file out: one that yields nothing is unexplained", async (context) => {
  const root = mkdtempSync(join(tmpdir(), "impact-"));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  const write = (path, text) => {
    mkdirSync(join(root, dirname(path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  const git = (...args) =>
    execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], {
      cwd: root,
      encoding: "utf8",
    });
  write("client/packages/a/src/plain.unit.test.ts", "export {};\n");
  write("client/packages/b/src/tagged.unit.test.ts", "export {};\n");
  git("init", "-q");
  git("add", "-A");
  git("commit", "-qm", "base");
  const base = git("rev-parse", "HEAD").trim();
  write("client/packages/a/src/plain.unit.test.ts", "export const a = 1;\n");
  write("client/packages/b/src/tagged.unit.test.ts", "export const b = 1;\n");

  const untagged = (file, features) => listed([], { file, features });
  const tests = [
    untagged("client/packages/a/src/plain.unit.test.ts", []),
    untagged("client/packages/b/src/tagged.unit.test.ts", ["tickets"]),
  ];
  const found = await impact({ cases: [] }, root, base, { discover: discovery(tests), requested: ["vitest"] });
  assert.deepEqual(found.unexplained, ["client/packages/a/src/plain.unit.test.ts"]);
  assert.deepEqual(
    found.inferred.map(({ feature }) => feature),
    ["tickets"],
  );
});

test("red needs executed tests that failed, and says why", async () => {
  const discover = discovery([listed(["TICKETS-TC-0001:aaaaaaaa"])]);
  const run = (passed, failed) => (command) => {
    const output = command.args.find((value) => value.startsWith("--outputFile.json=")).split("=")[1];
    const testResults = [
      { assertionResults: [{ failureMessages: failed ? ["AssertionError: kept case\n at x"] : [] }] },
    ];
    writeFileSync(output, JSON.stringify({ numPassedTests: passed, numFailedTests: failed, testResults }));
    return failed ? 1 : 0;
  };
  const red = async (spawn) => (await runCases(catalogue, ".", ["TICKETS-TC-0001"], { discover, spawn, red: true }))[0];
  const failing = await red(run(0, 1));
  assert.equal(failing.outcome, "red");
  assert.deepEqual(failing.runs[0].why, ["AssertionError: kept case"]);
  assert.equal((await red(run(1, 0))).outcome, "not-red");
  // A collection error fails the command and runs no test, which is no evidence.
  assert.equal((await red(() => 1)).outcome, "not-red");
});
