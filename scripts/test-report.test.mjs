import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
  checkResults,
  collect,
  executions,
  expectedResults,
  merge,
  sanitizeResult,
  summarize,
  testKey,
  totals,
} from "./test-report/results.mjs";
import { isFromNext, provenance, readPublished, reasonToKeep } from "./test-report/publish.mjs";

const raw = (overrides) => ({
  uuid: "a",
  name: "renews a session",
  fullName: "client:packages/auth/src/auth.unit.test.ts#renews a session",
  historyId: "h",
  status: "passed",
  labels: [],
  ...overrides,
});

function workspace(context, results) {
  const root = mkdtempSync(join(tmpdir(), "report-"));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  const input = join(root, "raw");
  mkdirSync(input);
  for (const result of results) writeFileSync(join(input, `${result.uuid}-result.json`), JSON.stringify(result));
  return { root, input };
}

const job = { source: "vitest", variant: "node", jobStatus: "success", sha: "abc", runId: "7", runAttempt: "1" };
const uploaded = (root, source = "vitest") => join(root, "artifacts", source);
const read = (directory) =>
  readdirSync(directory)
    .filter((name) => name.endsWith("-result.json"))
    .map((name) => JSON.parse(readFileSync(join(directory, name), "utf8")));

test("only named fields leave the job, and credentials in a message are masked", (context) => {
  const { root, input } = workspace(context, [
    raw({
      status: "failed",
      statusDetails: {
        message: "Expected Bearer abcdefghijklmnopqrstuvwxyz0123456789 for dev@example.com",
        trace: "secret trace",
      },
      steps: [{ name: 'fill "hunter2"' }],
      attachments: [{ name: "trace", source: "trace.zip" }],
      parameters: [{ name: "token", value: "hunter2" }],
      labels: [{ name: "host", value: "build-host-7" }],
    }),
  ]);
  collect({ ...job, input, output: uploaded(root) });
  const [result] = read(uploaded(root));
  const text = JSON.stringify(result);
  for (const secret of ["abcdefghijklmnopqrstuvwxyz", "dev@example.com", "hunter2", "secret trace", "build-host-7"]) {
    assert.ok(!text.includes(secret), secret);
  }
  assert.equal(result.status, "failed");
  assert.deepEqual(result.attachments, []);
});

test("declared metadata of each runner becomes the same labels", (context) => {
  const { root, input } = workspace(context, [
    raw({
      name: "[#12] keeps a key",
      labels: [
        { name: "tag", value: "testcase:TICKETS-TC-0001:k7P2mX9a" },
        { name: "tag", value: "feature/tickets" },
      ],
      steps: [{ name: "requirement: TICKET-FIELD-BR-0002" }],
    }),
  ]);
  collect({ ...job, input, output: uploaded(root) });
  const labels = read(uploaded(root))[0].labels.map(({ name, value }) => `${name}=${value}`);
  for (const label of [
    "testcase=TICKETS-TC-0001:k7P2mX9a",
    "feature=tickets",
    "requirement=TICKET-FIELD-BR-0002",
    "bug=12",
    "layer=unit",
    "runner=vitest",
  ]) {
    assert.ok(labels.includes(label), label);
  }
});

test("a run without results still succeeds, and the report sends nothing to third parties", () => {
  const workflow = readFileSync(new URL("../.github/workflows/test-report.yaml", import.meta.url), "utf8");
  const step = (name) => workflow.split("- name: ").find((part) => part.startsWith(name));
  // A change of documents only selects no test check, so there is no result file.
  assert.match(step("Upload the merged results"), /if-no-files-found: ignore/u);
  assert.match(step("Link the report"), /if \[ -n "\$RESULTS_URL" \]/u);
  assert.match(step("Remove the analytics of the report"), /googletagmanager/u);
});

test("the summary counts every feature, and a test in each of its features", () => {
  const result = (status, ...features) => ({
    status,
    historyId: [status, ...features].join(),
    labels: features.map((value) => ({ name: "feature", value })),
  });
  const text = summarize({
    sha: "abc",
    manifests: [],
    rejected: [],
    gaps: [],
    results: [
      result("passed", "tickets", "audit"),
      result("failed", "tickets"),
      result("passed"),
      result("passed", "@x"),
    ],
  });
  assert.match(text, /\| audit \| 1 \| 1 \| 0 \| 0 \| 0 \|/u);
  assert.match(text, /\| tickets \| 2 \| 1 \| 1 \| 0 \| 0 \|/u);
  // A name that is not a feature key is not written into the comment.
  assert.match(text, /\| \(no feature\) \| 2 \| 2 \| 0 \| 0 \| 0 \|/u);
  assert.doesNotMatch(text, /@x/u);
});

test("only a job that runs no code of the repository can write on the pull request", () => {
  const workflow = readFileSync(new URL("../.github/workflows/test-report.yaml", import.meta.url), "utf8");
  const [report, comment] = workflow.split(/^  comment:$/mu);
  assert.doesNotMatch(report, /: write$/mu);
  assert.match(comment, /pull-requests: write/u);
  assert.doesNotMatch(comment, /checkout|pnpm|node /u);
});

test("no text keeps a separator that splits a line of the history", (context) => {
  const title = "refuses a hidden character [1] A\u2028B\u2029C";
  const { root, input } = workspace(context, [
    raw({
      name: title,
      fullName: title,
      status: "failed",
      statusDetails: { message: title },
      labels: [{ name: "suite", value: title }],
    }),
  ]);
  collect({ ...job, input, output: uploaded(root) });
  assert.doesNotMatch(JSON.stringify(read(uploaded(root))), /[\u2028\u2029]/u);
});

test("browsers and jobs keep separate identities, and retries share one", (context) => {
  const chromium = { parameters: [{ name: "project", value: "chromium" }] };
  const { root, input } = workspace(context, [
    raw({ uuid: "a", status: "failed", start: 1, ...chromium }),
    raw({ uuid: "b", start: 2, ...chromium }),
    raw({ uuid: "c", parameters: [{ name: "project", value: "firefox" }] }),
  ]);
  // Only Playwright uploads one result for each attempt.
  collect({ ...job, source: "playwright-e2e", input, output: uploaded(root) });
  const results = read(uploaded(root));
  assert.equal(new Set(results.map(({ historyId }) => historyId)).size, 2);
  assert.deepEqual(totals(results), { tests: 2, passed: 1, failed: 0, skipped: 0, flaky: 1, unknown: 0 });
});

test("cancelled, missing and foreign evidence is shown as incomplete, never as passed", (context) => {
  const { root, input } = workspace(context, [raw({})]);
  collect({ ...job, input, output: uploaded(root), jobStatus: "cancelled" });
  collect({ ...job, input, output: uploaded(root, "junit"), source: "junit", sha: "other" });
  const output = join(root, "merged");
  const merged = merge({
    input: join(root, "artifacts"),
    output,
    sha: "abc",
    runId: 7,
    expected: [{ source: "junit" }],
  });
  assert.deepEqual(
    merged.gaps.map(({ source }) => source),
    ["vitest", "junit"],
  );
  assert.deepEqual(
    merged.rejected.map(({ artifact }) => artifact),
    ["junit"],
  );
  assert.equal(read(output).filter(({ status }) => status === "broken").length, 2);
  assert.match(summarize(merged), /Incomplete evidence/);
});

test("the selected checks say which sources must report", () => {
  assert.deepEqual(
    expectedResults(["client", "kubernetes_sandbox", "markdown"]).map(({ source, variant }) => `${source}/${variant}`),
    [
      "vitest/node",
      "vitest/modern-chromium",
      "vitest/modern-firefox-webkit",
      "vitest/chromium-125",
      "vitest/firefox-137",
      "vitest/webkit-17.4",
      "playwright-e2e/sandbox",
    ],
  );
});

test("the evidence join keeps only what ties an execution to its cases", () => {
  const named = { name: "testcase", value: "A-TC-0001:current1" };
  const result = (labels) => ({ fullName: "a#b", historyId: "run", status: "passed", start: 1, labels });
  const [entry, ...others] = executions([result([named, { name: "runner", value: "junit" }]), result([])]);
  assert.equal(others.length, 0);
  assert.deepEqual(Object.keys(entry), ["reference", "source", "test", "run", "status", "start"]);
  assert.deepEqual([entry.reference, entry.source], ["A-TC-0001:current1", "junit"]);
});

test("a single artifact, a failed job and a missing part of a source", (context) => {
  const root = mkdtempSync(join(tmpdir(), "single-"));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  const input = join(root, "raw");
  mkdirSync(input);
  writeFileSync(
    join(input, "a-result.json"),
    JSON.stringify({ uuid: "a", name: "a", fullName: "x.A.a", status: "passed" }),
  );
  const only = join(root, "artifacts");
  const manifest = collect({
    input,
    output: only,
    source: "junit",
    variant: "build",
    jobStatus: "success",
    sha: "abc",
    runId: 7,
  });
  assert.equal(manifest.complete, true);
  const merged = merge({
    input: only,
    output: join(root, "merged"),
    sha: "abc",
    runId: 7,
    expected: expectedResults(["server"]),
  });
  assert.equal(merged.results.length, 1);
  assert.deepEqual(
    merged.gaps.map(({ variant }) => variant),
    ["web-tests"],
  );
  const failed = collect({
    input,
    output: join(root, "failed"),
    source: "junit",
    variant: "build",
    jobStatus: "failure",
  });
  assert.equal(failed.complete, false);
});

test("only the first line of a message leaves the job", () => {
  const message = "Set-Cookie: session=abc123def456 /cb?code=SplxlOBeZQQYbYS6\n{ password: 'hunter2hunter2' }";
  const result = sanitizeResult(
    { uuid: "a", name: "a", status: "failed", statusDetails: { message } },
    { source: "vitest", variant: "node" },
  );
  assert.doesNotMatch(result.statusDetails.message, /abc123|SplxlOBe|hunter2/);
});

test("every variant that a selection expects is one that a workflow uploads", () => {
  const workflows = ["client", "server", "ui-visual", "ci-verification"]
    .map((name) => readFileSync(new URL(`../.github/workflows/${name}.yaml`, import.meta.url), "utf8"))
    .join("\n");
  for (const variant of Object.values(checkResults).flatMap(({ variants }) => variants)) {
    assert.ok(workflows.includes(variant), variant);
  }
});

test("one test has one key from its result and from native discovery", () => {
  const pairs = [
    ["vitest", "client:src/a.unit.test.ts#group keeps a b", "client/src/a.unit.test.ts › group > keeps a  b "],
    ["junit", "io.example.Rule.shouldHold", "io.example.Rule#shouldHold"],
    ["playwright-e2e", "sub/a.e2e.spec.ts › outer › title", "e2e/tests/sub/a.e2e.spec.ts › title"],
  ];
  for (const [source, result, listed] of pairs) assert.equal(testKey(source, result), testKey(source, listed), source);
});

test("each invocation and each repeated title stays a test of its own, and a retry does not", (context) => {
  const invocation = (id, status, start) => ({
    uuid: `${id}-${start}`,
    name: "rejects [1]",
    fullName: "a.B.rejects",
    testCaseId: "same",
    historyId: id,
    status,
    start,
    parameters: [{ name: "UniqueId", value: id }],
  });
  const identities = (source, results) => {
    const { root, input } = workspace(context, results);
    collect({ ...job, source, input, output: uploaded(root) });
    return read(uploaded(root)).map((result) => JSON.stringify([result.historyId, result.parameters]));
  };
  const two = [invocation("#1", "failed", 1), invocation("#2", "passed", 2)];
  assert.equal(new Set(identities("junit", two)).size, 2);
  const titled = [invocation("#1", "failed", 1), invocation("#1", "passed", 2)];
  assert.equal(new Set(identities("vitest", titled)).size, 2);
  assert.equal(new Set(identities("playwright-e2e", titled)).size, 1);
});

test("a job without the reporter answers with its status alone", (context) => {
  const { root, input } = workspace(context, []);
  const report = (jobStatus) => collect({ ...job, input, output: uploaded(root), statusOnly: true, jobStatus });
  assert.equal(report("success").complete, true);
  assert.equal(report("failure").complete, false);
});

const run = { sha: "abc", id: 7, number: 10 };
const evidence = { sha: "abc", runId: "7", runAttempt: "1", totals: { tests: 1, failed: 1 }, gaps: [] };

test("a published report names its own run, and incomplete evidence", () => {
  const gaps = [{ source: "junit", variant: "build", reason: "Job cancelled", sha: "abc" }];
  const next = provenance({ ...evidence, gaps, reused: ["client"] }, run);
  assert.equal(next.sha, "abc");
  assert.equal(next.runNumber, 10);
  assert.deepEqual(next.incomplete, [{ source: "junit", variant: "build", reason: "Job cancelled" }]);
  assert.deepEqual(next.reused, ["client"]);
  // A later attempt that left the report of the first one must not publish it as its own.
  assert.equal(provenance(evidence, { ...run, attempt: 2 }).runAttempt, 1);
  assert.throws(() => provenance({ ...evidence, runAttempt: undefined }, run), /no attempt/u);
  assert.throws(() => provenance({ ...evidence, sha: "other" }, run), /not of run 7/u);
  assert.throws(() => provenance({ ...evidence, runId: "8" }, run), /not of run 7/u);
});

test("an older run or attempt never replaces a newer report, and a run without results replaces none", () => {
  const next = provenance(evidence, run);
  const at = (runNumber, runAttempt) => reasonToKeep(next, { runNumber, runAttempt });
  assert.equal(reasonToKeep(next, null), null);
  assert.equal(at(9, 3), null);
  assert.equal(at(10, 1), null);
  assert.match(at(10, 2), /newer/u);
  assert.match(at(11, 1), /newer/u);
  assert.match(reasonToKeep({ ...next, totals: { tests: 0 } }, null), /no test result/u);
  const gap = [{ source: "junit" }];
  assert.equal(reasonToKeep({ ...next, totals: { tests: 0 }, incomplete: gap }, null), null);
});

test("only a CI run of a commit on the branch next may publish", () => {
  const ci = ".github/workflows/ci.yaml";
  assert.ok(isFromNext(ci, "identical"));
  assert.ok(isFromNext(ci, "ahead"));
  // A tag named next on a commit that the branch does not hold.
  assert.ok(!isFromNext(ci, "diverged"));
  assert.ok(!isFromNext(ci, "behind"));
  assert.ok(!isFromNext(".github/workflows/other.yaml", "identical"));
});

test("only a missing file means that nothing is published", async () => {
  const answer = (status, body) => async () => ({ status, ok: status < 300, json: async () => body });
  assert.equal(await readPublished("u", answer(404)), null);
  assert.deepEqual(await readPublished("u", answer(200, { runNumber: 1, runAttempt: 1 })), {
    runNumber: 1,
    runAttempt: 1,
  });
  await assert.rejects(readPublished("u", answer(503)), /503/u);
  await assert.rejects(readPublished("u", answer(200, {})), /names no run/u);
});

test("only a push to next of this repository can deploy, without installing anything", () => {
  const workflow = readFileSync(new URL("../.github/workflows/publish-report.yaml", import.meta.url), "utf8");
  assert.match(workflow, /^ {4}branches: \[next\]$/mu);
  for (const condition of [
    "workflow_run.event == 'push'",
    "workflow_run.head_branch == 'next'",
    "workflow_run.head_repository.full_name == github.repository",
    "workflow_run.conclusion != 'cancelled'",
    "vars.PUBLISH_ALLURE_REPORT == 'true'",
  ]) {
    assert.ok(workflow.includes(condition), condition);
  }
  assert.match(workflow, /if \(!isFromNext\(run\.path, compared\.status\)\)/u);
  // A cache is unpacked anywhere, so a poisoned one would run code with the deployment credential.
  assert.doesNotMatch(workflow, /pull_request|pnpm|mise-action|actions\/cache|^\s+ref:/mu);
});
