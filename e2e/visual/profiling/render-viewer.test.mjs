import assert from "node:assert/strict";
import test from "node:test";
import { classify, componentStats, renderViewerHtml } from "./render-viewer.mjs";

const base = { isFirstMount: false, props: [], state: false, context: false, hooks: [], parent: true };
const commit = {
  kind: "commit",
  tree: [
    { name: "Parent", depth: 0, actualDuration: 3, changeDescription: { ...base, state: true } },
    { name: "Stable", depth: 1, actualDuration: 1, changeDescription: base },
    { name: "Memo", depth: 1, actualDuration: 0, changeDescription: base },
    { name: "Changing", depth: 1, actualDuration: 1, changeDescription: { ...base, props: ["value"] } },
    { name: "<Evil>", depth: 1, actualDuration: 1, changeDescription: { ...base, isFirstMount: true } },
  ],
};

test("classifies render reasons", () => {
  assert.deepEqual(commit.tree.map(classify), ["state", "parent-only", "skipped", "props", "mount"]);
});

test("counts renders and ignores mounts and bailouts", () => {
  const stats = componentStats([commit, commit]);
  assert.deepEqual(
    stats.map((item) => [item.name, item.renders, item.parentOnly]),
    [
      ["Parent", 2, 0],
      ["Changing", 2, 0],
      ["Stable", 2, 2],
    ],
  );
});

test("renders an escaped viewer with a commit tree", () => {
  const html = renderViewerHtml({ mode: "scan", revision: "<r>", steps: [{ name: "Step", scanEvents: [commit] }] });
  assert.match(html, /Commit 1: 5 fibers/);
  assert.match(html, /&lt;Evil&gt;/);
  assert.doesNotMatch(html, /<Evil>/);
});
