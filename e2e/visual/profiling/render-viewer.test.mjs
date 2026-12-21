import assert from "node:assert/strict";
import test from "node:test";
import { classify, componentStats, isApplicationComponent, renderViewerHtml } from "./render-viewer.mjs";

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

test("keeps application components and drops host elements and framework internals", () => {
  const fiber = (name, tag, fileName) => ({ name, tag, source: { fileName } });
  assert.equal(isApplicationComponent(fiber("TicketList", 0, "http://x/_next/static/chunks/app_ticket.js")), true);
  assert.equal(isApplicationComponent(fiber("div", 5, "")), false);
  assert.equal(isApplicationComponent(fiber("Anonymous", 0, "")), false);
  assert.equal(isApplicationComponent(fiber("ErrorBoundary", 1, "http://x/chunks/0vhl_next_dist_client.js")), false);
  assert.equal(
    componentStats([commit], { applicationOnly: true }).some((item) => item.name === "<Evil>"),
    false,
  );
});
