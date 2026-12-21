import assert from "node:assert/strict";
import test from "node:test";
import { buildSystemReport } from "./system-report.mjs";

const base = { isFirstMount: false, props: [], state: false, context: false, hooks: [], parent: true };
const capture = (title, truncated = false) => ({
  title,
  truncated,
  pages: [{ url: "/", longTaskMs: 120, longTasks: 2 }],
  scanEvents: [
    {
      kind: "commit",
      tree: [
        { name: "Shell", depth: 0, actualDuration: 2, changeDescription: { ...base, state: true } },
        { name: "Menu|<x>", depth: 1, actualDuration: 1, changeDescription: base },
      ],
    },
  ],
});

test("aggregates parent-only renders across tests and escapes cells", () => {
  const markdown = buildSystemReport([capture("a"), capture("b")]);
  assert.match(markdown, /\| Menu&#124;&lt;x&gt; \| 2 \| 2 \|/);
  assert.match(markdown, /All captures complete/);
  assert.match(markdown, /Per-test render activity/);
});

test("reports missing or truncated evidence instead of a conclusion", () => {
  assert.match(buildSystemReport([]), /no conclusion/);
  assert.match(buildSystemReport([capture("a", true)]), /empty or truncated/);
});
