import assert from "node:assert/strict";
import test from "node:test";

import { allowedSkips, changeEvidence, checks, planFromFilters } from "./impact.mjs";

const base = "a".repeat(40);
const head = "b".repeat(40);
const event = { before: base, after: head };

function evidence(paths) {
  return changeEvidence("push", event, (command) => {
    if (command === "rev-parse") return head;
    if (command === "merge-base") return base;
    return paths.length ? paths.join("\0") + "\0" : "";
  });
}

function outputs(all, matched = {}) {
  return Object.fromEntries(
    ["all", "shared", ...checks.filter((name) => name !== "formatting")].map((name) => [
      name,
      JSON.stringify(name === "all" ? all : (matched[name] ?? [])),
    ]),
  );
}

test("routes action results and always selects version and formatting", () => {
  const path = "client/apps/web/src/page.tsx";
  const result = planFromFilters(
    evidence([path]),
    "success",
    outputs([path], { client: [path], kubernetes_integration: [path], ui_visual: [path] }),
  );
  assert.deepEqual(result.selected, ["client", "formatting", "kubernetes_integration", "version", "ui_visual"]);
  assert.deepEqual(planFromFilters(evidence([]), "success", outputs([])).selected, ["formatting", "version"]);
});

test("full verification on unknown paths, incomplete results, shared changes and failed actions", () => {
  const path = "README.md";
  const known = outputs([path], { markdown: [path] });
  assert.deepEqual(planFromFilters(evidence([path]), "failure", known).selected, checks);
  assert.deepEqual(planFromFilters(evidence([path]), "skipped", {}).selected, checks);
  assert.deepEqual(planFromFilters(evidence([path]), "success", outputs([path])).selected, checks);
  assert.deepEqual(planFromFilters(evidence([path, "unknown.bin"]), "success", known).selected, checks);
  assert.deepEqual(planFromFilters(evidence([path]), "success", { ...known, markdown: "" }).selected, checks);
  assert.deepEqual(
    planFromFilters(evidence(["VERSION"]), "success", outputs(["VERSION"], { shared: ["VERSION"] })).selected,
    checks,
  );
  assert.deepEqual(planFromFilters({ reason: "release pull request" }, "skipped", {}).selected, checks);
});

test("validates immutable revision range and refuses oversized or unavailable evidence", () => {
  assert.equal(evidence(["README.md"]).base, base);
  assert.ok(evidence(["x".repeat(33 * 1024)]).reason);
  assert.ok(changeEvidence("push", event, () => head).reason);
  assert.ok(changeEvidence("push", { before: "0".repeat(40), after: head }).reason);
  const pr = { pull_request: { base: { sha: base }, head: { sha: head, ref: "release/v1.0.0" } } };
  assert.ok(changeEvidence("pull_request", pr).reason);
  assert.ok(
    changeEvidence("push", event, () => {
      throw new Error("missing object");
    }).reason,
  );
});

test("only unselected jobs can be skipped and every needs entry must be present", () => {
  const selected = ["formatting", "version", "markdown"];
  const needs = Object.fromEntries(
    checks.map((check) => [check, { result: selected.includes(check) ? "success" : "skipped" }]),
  );
  needs.plan = { result: "success" };
  const skipped = checks.filter((check) => !selected.includes(check));
  assert.deepEqual(allowedSkips({ selected }, needs), skipped);
  for (const result of ["failure", "cancelled", "skipped"]) {
    assert.ok(!allowedSkips({ selected }, { ...needs, markdown: { result } }).includes("markdown"));
  }
  assert.throws(() => allowedSkips({ selected }, { ...needs, markdown: {} }), /Incomplete/);
  assert.throws(() => allowedSkips({ selected }, { ...needs, client: { result: "success" } }), /did not skip/);
  assert.throws(() => allowedSkips({ selected: ["version"] }, needs), /Invalid/);
});

test("version-only inputs are classified without selecting unrelated jobs", () => {
  const path = "scripts/versioning/version.test.mjs";
  const result = planFromFilters(evidence([path]), "success", outputs([path], { version: [path] }));
  assert.deepEqual(result.selected, ["formatting", "version"]);
});
