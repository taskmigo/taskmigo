import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test, { after } from "node:test";

import {
  allowedSkips,
  checks,
  inputFiles,
  inputIdentities,
  planRun,
  planVerification,
  requireSuccessfulVerification,
  verifiedInputs,
} from "./impact.mjs";
import { inputs } from "./inputs.mjs";

const root = mkdtempSync(join(tmpdir(), "impact-"));
after(() => rmSync(root, { recursive: true }));

const git = (...args) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8" }).trim();
const write = (path, content) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), content);
};
function commit(files) {
  for (const [path, content] of Object.entries(files)) write(path, content);
  git("add", "--", ".");
  const identity = ["-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid"];
  git(...identity, "commit", "--quiet", "--no-verify", "--no-gpg-sign", "--allow-empty", "--message", "Fixture");
  return git("rev-parse", "HEAD");
}
git("init", "--quiet");
const start = commit({ "README.md": "" });
const base = inputIdentities(start, root);

/** The checks that adding some files to one commit selects, without Formatting and Version, which always run. */
function selectedFor(paths, input = {}) {
  git("reset", "--quiet", "--hard", start);
  const head = commit(Object.fromEntries(paths.map((path) => [path, "content"])));
  const plan = planVerification({
    pullRequest: true,
    base,
    head: inputIdentities(head, root),
    ...input,
  });
  assert.ok(plan.selected.includes("formatting") && plan.selected.includes("version"));
  return plan.selected.filter((check) => check !== "formatting" && check !== "version").sort();
}
const every = checks.filter((check) => check !== "formatting" && check !== "version").sort();
const pullRequestChecks = checks.filter((check) => check !== "kubernetes_integration");

const cases = {
  ".github/dependabot.yml": ["yaml"],
  ".changes/fragments/maintenance-fixture.yaml": ["yaml"],
  ".github/pull_request_template.md": ["markdown", "policy"],
  ".github/policy/knowledge_metadata.py": ["policy", "yaml"],
  ".github/docker-bake.integration.hcl": ["kubernetes_integration", "kubernetes_sandbox"],
  ".github/ci/integration/task-runner.mjs": ["kubernetes_integration", "kubernetes_sandbox"],
  ".github/ci/integration/prepare.test.mjs": ["kubernetes_integration", "kubernetes_sandbox"],
  // Architecture and canonical artifact owners must reach their existing verification jobs.
  "server/testing/architecture/src/main/java/io/taskmigo/architecture/OnionArchitectureRules.java": [
    "kubernetes_integration",
    "kubernetes_sandbox",
    "qodana",
    "server",
    "traceability",
  ],
  "server/apps/web/src/test/java/io/taskmigo/ModulithArchitectureUnitTest.java": [
    "policy",
    "qodana",
    "server",
    "traceability",
  ],
  "client/.oxlintrc.json": [
    "client",
    "kubernetes_integration",
    "kubernetes_sandbox",
    "react_doctor",
    "traceability",
    "ui_visual",
  ],
  "client/packages/kernel/src/communication.unit.test.ts": [
    "client",
    "design",
    "policy",
    "react_doctor",
    "traceability",
  ],
  "testing/cases/tickets.feature": ["policy", "traceability"],
  "server/apps/openapi-generator/src/main/java/io/taskmigo/openapi/OpenApiGenerationConfiguration.java": [
    "kubernetes_integration",
    "kubernetes_sandbox",
    "qodana",
    "server",
    "traceability",
  ],
  "server/apps/web/src/main/resources/static/api/docs/openapi.yaml": [
    "kubernetes_integration",
    "kubernetes_sandbox",
    "qodana",
    "server",
    "traceability",
    "ui_visual",
    "yaml",
  ],
  "client/hosts/web/src/page.tsx": [
    "client",
    "design",
    "kubernetes_integration",
    "kubernetes_sandbox",
    "react_doctor",
    "traceability",
    "ui_visual",
  ],
  "client/packages/ui/src/field.browser.test.tsx": ["client", "design", "policy", "react_doctor", "traceability"],
  "client/packages/ui/src/field.stories.tsx": ["client", "design", "react_doctor", "traceability"],
  "client/packages/shadcn/src/components/button.tsx": [
    "client",
    "design",
    "kubernetes_integration",
    "kubernetes_sandbox",
    "react_doctor",
    "server",
    "shadcn_provenance",
    "traceability",
    "ui_visual",
  ],
  "client/scripts/check-shadcn.mjs": [
    "client",
    "kubernetes_integration",
    "kubernetes_sandbox",
    "react_doctor",
    "shadcn_provenance",
    "traceability",
    "ui_visual",
  ],
  "client/packages/foundation/src/locale.ts": [
    "client",
    "design",
    "kubernetes_integration",
    "kubernetes_sandbox",
    "react_doctor",
    "server",
    "traceability",
    "ui_visual",
  ],
  "server/modules/identity/src/main/resources/io/taskmigo/identity/user/time-zones.txt": [
    "client",
    "kubernetes_integration",
    "kubernetes_sandbox",
    "qodana",
    "server",
    "traceability",
  ],
  "client/packages/redis/src/connection.ts": [
    "client",
    "design",
    "kubernetes_integration",
    "kubernetes_sandbox",
    "react_doctor",
    "traceability",
    "ui_visual",
  ],
  "helm/taskmigo/templates/web.yaml": ["kubernetes_integration", "kubernetes_sandbox", "yaml"],
  "deploy/redis/start.sh": null,
  "e2e/tests/ticket/comments.spec.ts": ["kubernetes_integration", "kubernetes_sandbox", "policy", "traceability"],
  // The screenshots do not test the deployed system.
  "visual/screens/people.visual.spec.ts": ["policy", "traceability", "ui_visual"],
  "visual/backend/api/fixtures.ts": ["traceability", "ui_visual"],
  "visual/package.json": ["mise", "traceability", "ui_visual"],
  // The Client gate reads the requirements, but React Doctor reads only client code.
  "docs/product/tickets.md": [
    "client",
    "design",
    "kubernetes_integration",
    "kubernetes_sandbox",
    "markdown",
    "policy",
    "traceability",
    "yaml",
  ],
  "docs/design/screens/login.webp": ["ui_visual"],
  // The Design check reads the document, the tokens and the sources that the document names.
  "design/taskmigo.fig": ["design"],
  "design/package.json": ["design", "mise"],
  ".github/workflows/design.yaml": ["design", "yaml"],
  ".github/workflows/policy.yaml": ["policy", "yaml"],
  ".github/workflows/client.yaml": ["client", "yaml"],
  ".github/workflows/react-doctor.yaml": ["react_doctor", "yaml"],
  ".github/workflows/dockerfiles.yaml": ["dockerfiles", "yaml"],
  ".github/workflows/kubernetes-integration.yaml": ["kubernetes_integration", "kubernetes_sandbox", "yaml"],
  ".github/workflows/markdown.yaml": ["markdown", "yaml"],
  ".github/workflows/mise.yaml": ["mise", "yaml"],
  ".github/workflows/qodana.yaml": ["policy", "qodana", "yaml"],
  ".github/workflows/server.yaml": ["policy", "server", "yaml"],
  ".github/workflows/yaml.yaml": ["yaml"],
  ".github/workflows/ui-visual.yaml": ["ui_visual", "yaml"],
  ".github/workflows/traceability.yaml": ["traceability", "yaml"],
  ".github/policy/test-cases.mjs": ["client", "policy", "traceability"],
  ".github/workflows/ci.yaml": null,
  ".github/workflows/ci-verification.yaml": null,
  ".github/workflows/ci-retarget.yaml": null,
  ".github/workflows/version.yaml": null,
  ".github/workflows/formatting.yaml": null,
  ".github/workflows/prepare-release.yaml": null,
  ".github/workflows/release.yaml": null,
  ".github/workflows/shadcn-provenance.yaml": null,
  ".github/workflows/shadcn-generate.yaml": null,
  ".github/CODEOWNERS": null,
  ".github/ci/inputs.mjs": null,
  ".github/unknown-config.yml": null,
  "scripts/cli.mjs": null,
  VERSION: null,
  "mise.lock": null,
  "unknown.bin": null,
};

test("each file is an input of the checks that depend on it, and an unknown or shared one of all", () => {
  git("reset", "--quiet", "--hard", start);
  const files = inputFiles(commit(Object.fromEntries(Object.keys(cases).map((path) => [path, path]))), root);
  for (const [path, expected] of Object.entries(cases)) {
    const dependent = every.filter((check) => files[check].some((file) => file.endsWith("\t" + path)));
    assert.deepEqual(dependent, expected?.toSorted() ?? every, path);
  }
});

test("a change selects the checks of its files, and an unknown file selects all", () => {
  const dependabot = [".github/dependabot.yml", ".changes/fragments/maintenance-fixture.yaml"];
  assert.deepEqual(selectedFor([]), []);
  assert.deepEqual(selectedFor(dependabot), ["yaml"]);
  assert.deepEqual(selectedFor([...dependabot, ".github/workflows/client.yaml"]), ["client", "yaml"]);
  assert.deepEqual(selectedFor([...dependabot, "unknown.bin"], { pullRequest: false }), every);
});

test("removing or renaming a file counts as a change of its checks", () => {
  git("reset", "--quiet", "--hard", start);
  const before = commit({ "server/Example.java": "class Example {}" });
  git("mv", "server/Example.java", "server/Renamed.java");
  const plan = planVerification({
    base: inputIdentities(before, root),
    head: inputIdentities(commit({}), root),
  });
  assert.ok(plan.selected.includes("server"));
  assert.ok(!plan.selected.includes("client"));
});

test("every pattern matches a file of this repository, so that no moved file loses its check", () => {
  const repository = new URL("../..", import.meta.url).pathname;
  // The policy also names test files that nobody has written yet.
  const names = /^!|\*\.(test|spec)\.tsx?$|\*(Tests|IT)\.java$/;
  const patterns = Object.values(inputs)
    .flat()
    .filter((pattern) => !names.test(pattern));
  execFileSync("git", [
    ...["-C", repository, "ls-files", "--error-unmatch", "--"],
    ...patterns.map((pattern) => ":(top,glob)" + pattern),
  ]);
  assert.deepEqual(Object.keys(inputs).sort(), [...every, "shared"].sort());
});

test("a pull request repeats only the checks whose inputs changed since they passed", () => {
  git("reset", "--quiet", "--hard", start);
  const planned = (files, verified) =>
    planVerification({ pullRequest: true, base, head: inputIdentities(commit(files), root), verified });
  const first = planned({ "client/page.tsx": "1", "server/Example.java": "1", "docs/guide.md": "1" });
  assert.ok(["client", "kubernetes_sandbox", "server", "markdown"].every((name) => first.selected.includes(name)));

  // A cancelled run: the server had passed, the rest had not. The screenshots were captured, but not compared.
  const success = { result: "success" };
  const needs = { server: success, client: { result: "cancelled" }, qodana: success, ui_visual: success };
  const verified = verifiedInputs(first, needs);
  assert.deepEqual(verified, [first.identities.server]);
  const compared = { ui_visual: { ...success, outputs: { comparison: "success" } } };
  assert.deepEqual(verifiedInputs(first, compared), [first.identities.ui_visual]);

  const second = planned({ "client/page.tsx": "2" }, verified);
  assert.deepEqual(second.reused, ["server"]);
  assert.ok(!second.selected.includes("server"));
  assert.ok(second.selected.includes("client") && second.selected.includes("markdown"));
  assert.deepEqual(verifiedInputs(second, {}), verified);
  assert.ok(planned({ "server/Example.java": "2" }, verified).selected.includes("server"));
  assert.ok(planned({ "server/Example.java": "1", "mise.lock": "2" }, verified).selected.includes("server"));

  // The same merge commit, but another target branch.
  const input = { pullRequest: true, head: { server: "b" } };
  const { identities } = planVerification({ ...input, base: { server: "a" } });
  const again = { ...input, verified: [identities.server] };
  assert.deepEqual(planVerification({ ...again, base: { server: "a" } }).reused, ["server"]);
  assert.deepEqual(planVerification({ ...again, base: { server: "c" } }).reused, []);
});

test("the scenarios run in Sandbox for a pull request, and in both environments on next", () => {
  const scenarios = (paths, pullRequest) =>
    selectedFor(paths, { pullRequest }).filter((check) => check.startsWith("kubernetes_"));
  for (const path of ["client/page.tsx", "server/Example.java", "helm/values.yaml", "e2e/a.spec.ts", "unknown.bin"]) {
    assert.deepEqual(scenarios([path], true), ["kubernetes_sandbox"], path);
    assert.deepEqual(scenarios([path], false), ["kubernetes_integration", "kubernetes_sandbox"], path);
  }
  assert.deepEqual(scenarios(["docs/guide.md"], false), []);
});

test("a run on next trusts nothing that a pull request verified", () => {
  const head = { client: "a", kubernetes_integration: "b" };
  const plan = planVerification({ pullRequest: false, base: {}, head, verified: ["a", "b"] });
  assert.deepEqual(
    plan.selected,
    checks.filter((check) => check in { ...head, formatting: "", version: "" }),
  );
  assert.deepEqual(plan.reused, []);
  assert.deepEqual(verifiedInputs(plan, { client: { result: "success" } }), []);
  assert.deepEqual(selectedFor(["docs/guide.md"], { pullRequest: false }), ["markdown", "policy", "yaml"]);
});

test("a run compares its commit with the target branch or with the previous push", () => {
  git("reset", "--quiet", "--hard", start);
  const before = commit({ "server/Example.java": "1" });
  const sha = commit({ "client/page.tsx": "1" });
  const core = { info() {}, warning() {} };
  const plan = (eventName, payload) => planRun({ core, context: { eventName, payload, sha } }, root).selected;
  assert.ok(plan("pull_request", {}).includes("client"));
  assert.ok(!plan("pull_request", {}).includes("server"));
  assert.ok(!plan("push", { before }).includes("server"));
  assert.ok(plan("push", { before: start }).includes("server"));

  // A retarget starts a run before GitHub has merged into the new target branch.
  const retarget = (target) => ({ changes: { base: {} }, pull_request: { base: { sha: target } } });
  assert.ok(!plan("pull_request", retarget(before)).includes("server"));
  assert.deepEqual(plan("pull_request", retarget(start)), pullRequestChecks);
  // A revision that is not available.
  assert.deepEqual(plan("push", { before: "0".repeat(40) }), checks);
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

test("React Doctor blocks introduced warnings and errors through its own selected gate", () => {
  const workflow = readFileSync(new URL("../workflows/react-doctor.yaml", import.meta.url), "utf8");
  const doctor = workflow.split("\n  react-doctor:\n")[1] ?? "";
  assert.match(doctor, /fetch-depth: 0/);
  assert.match(doctor, /MISE_ENABLE_TOOLS: node,pnpm/);
  assert.match(doctor, /uses: jdx\/mise-action@v5\.6\.2/);
  assert.match(
    doctor,
    /uses: millionco\/react-doctor@v2\n        with:\n          node-version: \$\{\{ steps\.runtime\.outputs\.node \}\}\n          blocking: warning\n          scope: changed\n/,
  );
  assert.doesNotMatch(doctor, /continue-on-error:/);

  const selected = ["react_doctor", "formatting", "version"];
  const needs = Object.fromEntries(
    checks.map((check) => [check, { result: selected.includes(check) ? "success" : "skipped" }]),
  );
  needs.plan = { result: "success" };
  for (const result of ["failure", "cancelled", "skipped"]) {
    assert.ok(!allowedSkips({ selected }, { ...needs, react_doctor: { result } }).includes("react_doctor"));
  }
});

// #782: a pull request that changes only a product document runs the Client unit tests, which read the requirements,
// but it changes no client code, so React Doctor must not run.
test("[#782] a product document runs the Client gate but not React Doctor", () => {
  assert.ok(checks.includes("react_doctor"));
  const selected = selectedFor(["docs/product/search.md"]);
  assert.ok(selected.includes("client"));
  assert.ok(!selected.includes("react_doctor"));
});

test("a client change runs React Doctor with the Client gate", () => {
  const selected = selectedFor(["client/hosts/web/src/page.tsx"]);
  assert.ok(selected.includes("client"));
  assert.ok(selected.includes("react_doctor"));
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
