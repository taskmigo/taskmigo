import assert from "node:assert/strict";
import test from "node:test";

import { checks } from "./impact.mjs";
import { reviewScenario, scenarios } from "./scenario-review.mjs";

function evidence(scenario) {
  const spec = scenarios[scenario];
  const selected = [...new Set(["formatting", "version", "yaml", ...spec.selected])];
  const gate = spec.failure ? "failure" : "success";
  const needs = Object.fromEntries(
    checks.map((check) => [
      check,
      { result: selected.includes(check) ? (spec.failure === check ? "failure" : "success") : "skipped" },
    ]),
  );
  needs.plan = { result: "success" };
  needs.gate = { result: gate };
  return {
    scenario,
    paths: [...spec.paths, `.changes/fragments/maintenance-ci-review-${scenario}.yaml`],
    plan: { selected, reason: spec.reason ?? "classified changes" },
    needs,
    jobs: [{ name: "CI gate", status: "completed", conclusion: gate }],
  };
}

test("accepts complete positive and intentional-failure scenario results", () => {
  for (const scenario of Object.keys(scenarios)) {
    assert.deepEqual(reviewScenario(evidence(scenario)).errors, [], scenario);
  }
});

test("rejects unexpected execution, skip, changed files and stale or incomplete gate evidence", () => {
  const input = evidence("ticket");
  assert.ok(reviewScenario({ ...input, paths: [] }).errors.length);
  assert.ok(reviewScenario({ ...input, plan: { ...input.plan, selected: checks } }).errors.length);
  assert.ok(reviewScenario({ ...input, jobs: [] }).errors.length);
  assert.ok(reviewScenario({ ...input, jobs: [...input.jobs, ...input.jobs] }).errors.length);
  assert.ok(reviewScenario({ ...input, jobs: [{ ...input.jobs[0], status: "in_progress" }] }).errors.length);
  assert.ok(reviewScenario({ ...input, needs: { ...input.needs, server: { result: "skipped" } } }).errors.length);
  assert.ok(
    reviewScenario({ ...input, needs: { ...input.needs, authorization_performance: { result: "success" } } }).errors
      .length,
  );
  assert.ok(reviewScenario({ ...input, needs: {} }).errors.length);
  assert.throws(() => reviewScenario({ ...input, scenario: "not-a-scenario" }), /Unknown/);
});

test("a failed selected job must be rejected by the actual CI gate", () => {
  const input = evidence("gate-failure");
  assert.ok(reviewScenario({ ...input, needs: { ...input.needs, gate: { result: "success" } } }).errors.length);
  assert.ok(reviewScenario({ ...input, jobs: [{ ...input.jobs[0], conclusion: "success" }] }).errors.length);
});
