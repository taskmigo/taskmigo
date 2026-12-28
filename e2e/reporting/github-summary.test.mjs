import assert from "node:assert/strict";
import { test } from "node:test";

import { renderTestSummary, testCommitStatus } from "./github-summary.mjs";

function fixture() {
  return {
    stats: { expected: 1, flaky: 1, unexpected: 1, skipped: 1, duration: 1000 },
    suites: [
      {
        file: "authentication/sign-in.e2e.spec.ts",
        specs: [
          {
            tests: [
              { status: "expected", projectName: "chromium" },
              { status: "flaky", projectName: "chromium" },
            ],
          },
        ],
      },
      {
        file: "ticket/editing.spec.ts",
        suites: [{ specs: [{ tests: [{ status: "unexpected" }, { status: "skipped" }] }] }],
      },
    ],
  };
}

test("renders a compact feature table from native outcomes", () => {
  assert.equal(
    renderTestSummary(fixture()),
    [
      "**1/4 passed** · 1.0s · Chromium",
      "",
      "| Feature | Passed | Flaky | Failed | Skipped |",
      "| --- | ---: | ---: | ---: | ---: |",
      "| Authentication | 1/2 | 1 | 0 | 0 |",
      "| Ticket | 0/2 | 0 | 1 | 1 |",
      "| **Total** | 1/4 | 1 | 1 | 1 |",
    ].join("\n"),
  );
});

test("rejects inconsistent native counts even when the total is unchanged", () => {
  const report = fixture();
  report.stats.expected = 2;
  report.stats.flaky = 0;
  assert.throws(() => renderTestSummary(report), /outcomes do not match/);
});

test("publishes failure for flaky tests and independent job failures", () => {
  const report = fixture();
  assert.equal(testCommitStatus("success", "success", report).state, "failure");
  const clean = { stats: { expected: 13, flaky: 0, unexpected: 0, skipped: 0 } };
  assert.deepEqual(testCommitStatus("success", "success", clean), {
    state: "success",
    description: "13/13 passed · 0 flaky · 0 failed · 0 skipped",
  });
  assert.equal(testCommitStatus("failure", "success", clean).state, "failure");
  assert.equal(testCommitStatus("success", "failure", clean).state, "failure");
  assert.equal(testCommitStatus("success", "skipped", undefined).state, "error");
  assert.equal(
    testCommitStatus("success", "success", { stats: { expected: 0, flaky: 0, unexpected: 0, skipped: 1 } }).state,
    "failure",
  );
});
