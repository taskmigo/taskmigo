import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { allowedSkips, changeEvidence, checks, planFromFilters, requireSuccessfulVerification } from "./impact.mjs";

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
    ["all", "shared", ...checks.filter((name) => !["formatting", "version"].includes(name))].map((name) => [
      name,
      JSON.stringify(name === "all" ? all : (matched[name] ?? [])),
    ]),
  );
}

test("routes action results and always selects version and formatting", () => {
  const path = "client/hosts/web/src/page.tsx";
  const result = planFromFilters(
    evidence([path]),
    "success",
    outputs([path], { client: [path], kubernetes_integration: [path], ui_visual: [path] }),
  );
  assert.deepEqual(result.selected, ["client", "formatting", "kubernetes_integration", "version", "ui_visual"]);
  assert.deepEqual(planFromFilters(evidence([]), "success", outputs([])).selected, ["formatting", "version"]);
});

test("selects Shadcn provenance only for upstream inputs and preserves ordinary change routing", () => {
  for (const path of [
    "client/hosts/web/src/page.tsx",
    "client/hosts/authorization/src/main.tsx",
    "client/packages/ui/src/forms/FormInput.tsx",
  ]) {
    const selected = planFromFilters(evidence([path]), "success", outputs([path], { client: [path] })).selected;
    assert.ok(selected.includes("client"));
    assert.ok(!selected.includes("shadcn_provenance"));
  }

  const serverPath = "server/apps/web/src/main/java/Example.java";
  const serverPlan = planFromFilters(
    evidence([serverPath]),
    "success",
    outputs([serverPath], { server: [serverPath] }),
  );
  assert.ok(!serverPlan.selected.includes("client"));
  assert.ok(!serverPlan.selected.includes("shadcn_provenance"));

  for (const path of [
    "client/packages/shadcn/src/components/button.tsx",
    "client/packages/shadcn/upstream.json",
    "client/packages/shadcn/components.json",
    "client/packages/shadcn/src/hooks/custom.ts",
    "client/packages/shadcn/custom.css",
    "client/packages/shadcn/package.json",
    "client/packages/shadcn/.npmrc",
    "client/scripts/check-shadcn.mjs",
  ]) {
    const matched = outputs([path], { client: [path], shadcn_provenance: [path] });
    assert.deepEqual(planFromFilters(evidence([path]), "success", matched).selected, [
      "client",
      "formatting",
      "shadcn_provenance",
      "version",
    ]);
    assert.deepEqual(
      planFromFilters(evidence([path]), "success", { ...matched, shadcn_provenance: "" }).selected,
      checks,
    );
  }

  const sharedPath = ".github/workflows/shadcn-provenance.yaml";
  assert.deepEqual(
    planFromFilters(evidence([sharedPath]), "success", outputs([sharedPath], { shared: [sharedPath] })).selected,
    checks,
  );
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

test("Shadcn provenance is required when selected and cannot disappear from the CI gate", () => {
  const selected = ["formatting", "version", "shadcn_provenance"];
  const needs = Object.fromEntries(
    checks.map((check) => [check, { result: selected.includes(check) ? "success" : "skipped" }]),
  );
  needs.plan = { result: "success" };
  for (const result of ["failure", "cancelled", "skipped"]) {
    assert.ok(!allowedSkips({ selected }, { ...needs, shadcn_provenance: { result } }).includes("shadcn_provenance"));
  }
  const { shadcn_provenance: omitted, ...incomplete } = needs;
  assert.ok(omitted);
  assert.throws(() => allowedSkips({ selected }, incomplete), /Incomplete/);
  assert.throws(() => allowedSkips({ selected: ["formatting", "version"] }, needs), /did not skip/);
});

test("React Doctor blocks introduced warnings and errors through the selected Client gate", () => {
  const workflow = readFileSync(new URL("../workflows/client.yaml", import.meta.url), "utf8");
  const doctor = workflow.split("\n  react-doctor:\n")[1]?.split("\n  verify:\n")[0] ?? "";
  assert.match(doctor, /fetch-depth: 0/);
  assert.match(doctor, /MISE_ENABLE_TOOLS: node,pnpm/);
  assert.match(doctor, /^        uses: jdx\/mise-action@v5\.\d+\.\d+$/m);
  assert.match(
    doctor,
    /uses: millionco\/react-doctor@v2\n        with:\n          node-version: \$\{\{ steps\.runtime\.outputs\.node \}\}\n          blocking: warning\n          scope: changed\n/,
  );
  assert.doesNotMatch(doctor, /continue-on-error:/);

  const selected = ["client", "formatting", "version"];
  const needs = Object.fromEntries(
    checks.map((check) => [check, { result: selected.includes(check) ? "success" : "skipped" }]),
  );
  needs.plan = { result: "success" };
  for (const result of ["failure", "cancelled", "skipped"]) {
    assert.ok(!allowedSkips({ selected }, { ...needs, client: { result } }).includes("client"));
  }
});

test("aggregate gate rejects any selected non-success and incomplete results without a report", () => {
  const selected = ["formatting", "version", "client"];
  const needs = Object.fromEntries(
    checks.map((check) => [check, { result: selected.includes(check) ? "success" : "skipped" }]),
  );
  needs.plan = { result: "success" };
  requireSuccessfulVerification({ selected }, needs);
  for (const name of ["plan", ...selected]) {
    for (const result of ["failure", "cancelled", "skipped", "unknown"]) {
      assert.throws(
        () => requireSuccessfulVerification({ selected }, { ...needs, [name]: { result } }),
        /Verification did not succeed/,
      );
    }
  }
  assert.throws(() => requireSuccessfulVerification({ selected }, { ...needs, server: {} }), /Incomplete/);
  assert.throws(
    () => requireSuccessfulVerification({ selected }, { ...needs, server: { result: "success" } }),
    /did not skip/,
  );
  assert.throws(() => requireSuccessfulVerification({ selected: ["version"] }, needs), /Invalid/);
});
