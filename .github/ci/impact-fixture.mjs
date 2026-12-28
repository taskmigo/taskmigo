import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { checks, planFromFilters } from "./impact.mjs";

const cases = {
  ".github/dependabot.yml": ["yaml"],
  ".changes/fragments/maintenance-fixture.yaml": ["yaml"],
  ".github/pull_request_template.md": ["markdown", "policy"],
  ".github/policy/knowledge_metadata.py": ["policy", "yaml"],
  ".github/docker-bake.integration.hcl": ["kubernetes_integration"],
  ".github/ci/integration/task-runner.mjs": ["kubernetes_integration"],
  ".github/ci/integration/prepare.test.mjs": ["kubernetes_integration"],
  // Architecture and canonical artifact owners must reach their existing verification jobs.
  "server/testing/architecture/src/main/java/io/taskmigo/architecture/OnionArchitectureRules.java": [
    "kubernetes_integration",
    "qodana",
    "server",
    "traceability",
  ],
  "server/apps/web/src/test/java/io/taskmigo/ModulithArchitectureUnitTest.java": [
    "kubernetes_integration",
    "policy",
    "qodana",
    "server",
    "traceability",
  ],
  "client/.oxlintrc.json": ["client", "kubernetes_integration", "traceability", "ui_visual"],
  "client/packages/kernel/src/communication.unit.test.ts": [
    "client",
    "kubernetes_integration",
    "policy",
    "traceability",
    "ui_visual",
  ],
  "testing/cases/tickets.md": ["markdown", "policy", "traceability"],
  "server/apps/openapi-generator/src/main/java/io/taskmigo/openapi/OpenApiGenerationConfiguration.java": [
    "kubernetes_integration",
    "qodana",
    "server",
    "traceability",
  ],
  "server/apps/web/src/main/resources/static/api/docs/openapi.yaml": [
    "kubernetes_integration",
    "qodana",
    "server",
    "traceability",
    "ui_visual",
    "yaml",
  ],
  ".github/workflows/policy.yaml": ["policy", "yaml"],
  ".github/workflows/client.yaml": ["client", "yaml"],
  ".github/workflows/dockerfiles.yaml": ["dockerfiles", "yaml"],
  ".github/workflows/kubernetes-integration.yaml": ["kubernetes_integration", "yaml"],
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
  ".github/ci/filters.yaml": null,
  ".github/unknown-config.yml": null,
  "unknown.bin": null,
};

const paths = Object.keys(cases);

function prepare() {
  const root = join(process.env.RUNNER_TEMP, "impact-fixture");
  mkdirSync(root);
  const git = (...args) => execFileSync("git", ["-C", root, ...args]);
  git("init", "--quiet");
  git(
    "-c",
    "user.name=Fixture",
    "-c",
    "user.email=fixture@example.invalid",
    "commit",
    "--quiet",
    "--allow-empty",
    "-m",
    "Base",
  );
  for (const path of paths) {
    const file = join(root, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, "");
  }
  git("add", "--", ".");
}

function verify() {
  const actual = JSON.parse(process.env.FIXTURE_OUTPUTS);
  const keys = ["all", "shared", ...checks.filter((name) => !["formatting", "version"].includes(name))];
  const matched = Object.fromEntries(keys.map((name) => [name, JSON.parse(actual[name + "_files"])]));
  assert.deepEqual([...matched.all].sort(), [...paths].sort());

  function plan(selectedPaths) {
    const digest = createHash("sha256")
      .update(JSON.stringify([...selectedPaths].sort()))
      .digest("hex");
    const selected = new Set(selectedPaths);
    const outputs = Object.fromEntries(
      keys.map((name) => [name, JSON.stringify(matched[name].filter((path) => selected.has(path)))]),
    );
    return planFromFilters({ base: "fixture", digest }, "success", outputs);
  }

  for (const [path, expected] of Object.entries(cases)) {
    const result = plan([path]);
    const required = new Set(["formatting", "version", ...(expected ?? [])]);
    const selected = expected === null ? checks : checks.filter((name) => required.has(name));
    assert.deepEqual(result.selected, selected, path);
    if (expected === null) {
      assert.equal(
        result.reason,
        path === "unknown.bin" ? "unclassified change" : "shared CI, tooling or version input",
        path,
      );
    } else {
      assert.equal(result.reason, "classified changes", path);
    }
  }

  const dependabot = [".github/dependabot.yml", ".changes/fragments/maintenance-fixture.yaml"];
  assert.deepEqual(plan(dependabot).selected, ["formatting", "version", "yaml"]);
  assert.deepEqual(plan([...dependabot, ".github/workflows/client.yaml"]).selected, [
    "client",
    "formatting",
    "version",
    "yaml",
  ]);
  assert.deepEqual(plan([...dependabot, "unknown.bin"]).selected, checks);
  assert.deepEqual(plan([...dependabot, ".github/workflows/ci.yaml"]).selected, checks);
  console.log("Actual path-filter routing verified for all fixture cases.");
}

switch (process.argv[2]) {
  case "prepare":
    prepare();
    break;
  case "verify":
    verify();
    break;
  default:
    throw new Error("Expected prepare or verify");
}
