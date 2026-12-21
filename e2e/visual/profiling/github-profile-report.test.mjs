import assert from "node:assert/strict";
import test from "node:test";
import { buildGitHubReport, residualCandidates, scanCandidates } from "./github-profile-report.mjs";

const reports = [0, 1, 2, 3].map((repeat) => ({
  success: true,
  mode: "scan",
  scenario: "Create ticket",
  repeat,
  steps: [
    {
      name: "Type",
      scanSummary: { truncated: false },
      scanEvents: [
        {
          kind: "commit",
          tree: [
            {
              name: "Wrapper",
              depth: 0,
              actualDuration: repeat === 0 ? 1000 : repeat * 2,
              changeDescription: { parent: true, props: [], hooks: [] },
            },
            {
              name: "Select|Root",
              ownerName: "<Owner>",
              depth: 1,
              actualDuration: repeat === 0 ? 1000 : repeat * 2,
              changeDescription: { parent: true, props: [], hooks: [] },
            },
          ],
        },
      ],
    },
  ],
}));

test("ranks retained median candidates, not warm-up", () => {
  const [flow] = scanCandidates(reports);
  assert.equal(flow.candidates[0].count, 1);
  assert.equal(flow.candidates.length, 1);
  assert.equal(flow.candidates[0].name, "Select|Root");
  assert.equal(flow.candidates[0].duration, 4);
  assert.throws(() => scanCandidates(reports.slice(0, 3)), /three retained/);
  assert.throws(() => scanCandidates([...reports, reports[1]]), /Duplicate/);
});

test("puts actionable findings before collapsed timing details and escapes cells", () => {
  const comparison = {
    rows: [{ scenario: "Create ticket", step: "Type", baseMedianMs: 10, headMedianMs: 12, deltaPercent: 20 }],
  };
  const markdown = buildGitHubReport({
    status: "success",
    revision: "head",
    base: "base",
    comparison,
    overhead: { native: comparison, scan: comparison },
    scanReports: reports,
  });
  assert.match(markdown, /not established/);
  assert.match(markdown, /Render activity per action/);
  assert.match(markdown, /Select&#124;Root/);
  assert.match(markdown, /&lt;Owner&gt;/);
  assert.ok(markdown.indexOf("Where to investigate") < markdown.indexOf("<details>"));
});

test("failed run does not show stale performance results", () => {
  const markdown = buildGitHubReport({ status: "failure", revision: "head", base: "base", scanReports: reports });
  assert.match(markdown, /Evidence incomplete/);
  assert.doesNotMatch(markdown, /Where to investigate/);
});

test("does not rank an inclusive ancestor or a fiber with changed props as residual parent-only work", () => {
  const change = { parent: true, props: [], hooks: [] };
  const candidates = residualCandidates([
    {
      kind: "commit",
      tree: [
        { name: "Wrapper", depth: 0, actualDuration: 10, changeDescription: change },
        { name: "Child", depth: 1, actualDuration: 10, changeDescription: { ...change, props: ["value"] } },
      ],
    },
  ]);
  assert.equal(candidates.size, 0);
});
