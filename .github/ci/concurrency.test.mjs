import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const readWorkflow = (name) => readFileSync(new URL("../workflows/" + name, import.meta.url), "utf8");
const ci = readWorkflow("ci.yaml");
const retarget = readWorkflow("ci-retarget.yaml");
const verification = readWorkflow("ci-verification.yaml");
const expression = (value) => "$" + "{{ " + value + " }}";
const calls = (workflow) => [...workflow.matchAll(/^\s+uses: \.\/\.github\/workflows\/([^\s]+\.ya?ml)\s*$/gm)];
const jobs = (workflow) => [...workflow.matchAll(/^  ([a-z_-]+):\n    name: (.+)$/gm)];

const historyLock = [
  "    concurrency:",
  "      group: allure-history-" + expression("github.event_name == 'push' && 'next' || github.run_id"),
  "      cancel-in-progress: false",
  "      queue: max",
  "",
].join("\n");

test("real CI and retarget share supersession, metadata edits never cancel verification", () => {
  assert.ok(ci.includes("  group: ci-" + expression("github.event.pull_request.number || github.run_id")));
  assert.ok(ci.includes("  cancel-in-progress: " + expression("github.event_name == 'pull_request'")));
  assert.ok(
    retarget.includes(
      "  group: ci-" +
        expression(
          "github.event.changes.base == null && format('metadata-{0}', github.run_id) || github.event.pull_request.number",
        ),
    ),
  );
  assert.ok(retarget.includes("  cancel-in-progress: " + expression("github.event.changes.base != null")));

  const seen = new Set();
  function visit(workflow) {
    for (const [, filename] of calls(workflow)) {
      if (seen.has(filename)) continue;
      seen.add(filename);
      const called = readWorkflow(filename);
      // The history lock of the test report is the only group below a caller, and it cancels nothing.
      if (filename === "test-report.yaml") assert.ok(called.includes(historyLock), "the history lock");
      const locked = filename === "test-report.yaml" ? called.replace(historyLock, "") : called;
      assert.doesNotMatch(locked, /^\s*["']?concurrency["']?\s*:/m, filename);
      visit(called);
    }
  }

  visit(ci);
  visit(retarget);
  assert.ok(seen.has("ci-verification.yaml"));
  assert.equal(seen.size, 17);
});

test("metadata edits use a different workflow identity, never a newer suite for CI", () => {
  assert.ok(ci.includes("name: CI\n"));
  assert.ok(ci.includes("types: [opened, reopened, synchronize, ready_for_review, converted_to_draft]"));
  assert.ok(ci.includes("  push:\n    branches: [next]"));
  assert.doesNotMatch(ci, /\bedited\b|github\.event\.changes\.base/);
  assert.ok(retarget.includes("name: CI Retarget\n"));
  assert.ok(retarget.includes("types: [edited]"));
  assert.ok(retarget.includes("    if: " + expression("github.event.changes.base != null")));
  assert.deepEqual(
    jobs(ci).map(([, id, name]) => [id, name]),
    [["verification", "Verification"]],
  );
  assert.deepEqual(
    jobs(retarget).map(([, id, name]) => [id, name]),
    [["verification", "Retarget verification"]],
  );
  for (const workflow of [ci, retarget]) {
    assert.deepEqual(
      calls(workflow).map(([, filename]) => filename),
      ["ci-verification.yaml"],
    );
    assert.doesNotMatch(workflow, /^    name:.*\$\{\{/m);
    assert.doesNotMatch(workflow, /pull_request_target|workflow_dispatch/);
  }
});

test("both event paths retain the full fail-closed graph without duplicate reports", () => {
  assert.ok(verification.includes("on:\n  workflow_call:"));
  assert.doesNotMatch(verification, /github\.event\.changes\.base|Ignored \/|^    name:.*\$\{\{/m);
  assert.equal(jobs(verification).length, 19);
  assert.ok(verification.includes("    name: Change impact\n    runs-on:"));
  assert.ok(verification.includes("    name: CI gate\n    if: " + expression("always()")));
  const leaves = [...verification.matchAll(/^  ([a-z_]+):\n    name: .*\n    needs: plan\n    if: (.+)$/gm)];
  assert.equal(leaves.length, 16);
  for (const [, , condition] of leaves) {
    assert.ok(condition.startsWith("$" + "{{ needs.plan.result == 'success' && "));
  }
  assert.ok(verification.includes("requireSuccessfulVerification(JSON.parse(process.env.CI_SELECTION"));
  assert.doesNotMatch(
    verification,
    /core\.summary|GITHUB_STEP_SUMMARY|alls-green|revision-status\.mjs|publishRevisionStatus/,
  );
});
