import assert from "node:assert/strict";
import test from "node:test";
import { renderHtml, summarizeMeasures, summarizeScan } from "./render-report.mjs";

test("groups component track entries without claiming exclusive time", () => {
  assert.deepEqual(
    summarizeMeasures([
      { name: "\u200bEditor", durationMs: 2 },
      { name: "Editor", durationMs: 3 },
      { name: "Sidebar", durationMs: 1 },
    ]),
    [
      { name: "Editor", count: 2, inclusiveDurationMs: 5 },
      { name: "Sidebar", count: 1, inclusiveDurationMs: 1 },
    ],
  );
  assert.throws(() => summarizeMeasures([{ name: "Editor", durationMs: -1 }]));
});

test("distinguishes unavailable instrumentation from empty data and escapes labels", () => {
  const html = renderHtml({
    mode: "diagnostic",
    revision: "<revision>",
    browser: "chromium",
    steps: [
      { name: "Missing", elapsedMs: 1, componentTracks: [] },
      { name: "Disabled", elapsedMs: 2, componentTracks: null },
    ],
  });
  assert.match(html, /capture is invalid/);
  assert.match(html, /instrumentation disabled/);
  assert.match(html, /&lt;revision&gt;/);
});

test("reports parent-only candidates without classifying changed props as wasted renders", () => {
  const change = { isFirstMount: false, props: [], state: false, context: false, hooks: [], parent: true };
  const result = summarizeScan([
    {
      kind: "commit",
      tree: [
        { name: "Stable", actualDuration: 2, changeDescription: change },
        { name: "Changing", actualDuration: 2, changeDescription: { ...change, props: ["value"] } },
        { name: "Memo", actualDuration: 0, changeDescription: change },
        { name: "Mount", actualDuration: 2, changeDescription: { ...change, isFirstMount: true } },
      ],
    },
  ]);
  assert.equal(result.commits, 1);
  assert.equal(result.truncated, false);
  assert.deepEqual(result.profilingHooks, []);
  assert.deepEqual(
    result.components.map(({ name, parentOnly }) => [name, parentOnly]),
    [
      ["Stable", 1],
      ["Changing", 0],
    ],
  );
  assert.deepEqual(result.components[1].changedProps, ["value"]);
  assert.equal(result.components[0].inclusiveDurationMs, 2);
  assert.equal(result.components[0].parentOnlyDurationMs, 2);
  assert.equal(result.components[1].parentOnlyDurationMs, 0);
  assert.equal(summarizeScan([{ kind: "capture-overflow" }]).truncated, true);
  assert.deepEqual(
    summarizeScan([
      { kind: "profiling-hooks-status", reactVersion: "19.3-canary", available: false, reason: "no-inject-method" },
    ]).profilingHooks,
    [{ reactVersion: "19.3-canary", available: false, reason: "no-inject-method" }],
  );
});
