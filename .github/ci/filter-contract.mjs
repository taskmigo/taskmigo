import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { appendFileSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";

import { changeEvidence, checks, planFromFilters } from "./impact.mjs";

const backend = ["kubernetes_integration", "qodana", "server"];
const fixtures = {
  "server/modules/ticket/src/main/java/Ticket.java": backend,
  "server/modules/authorization/src/main/java/Policy.java": backend,
  "server/apps/web/src/main/resources/static/api/docs/openapi.yaml": [...backend, "yaml", "ui_visual"],
  "server/testing/architecture/src/test/java/ArchitectureTest.java": backend,
  "server/testing/postgres/src/main/java/PostgresDatabaseReset.java": backend,
  "server/testing/postgres/src/test/java/PostgresBackendDrainTest.java": backend,
  "server/testing/postgres/build.gradle.kts": ["authorization_performance", ...backend],
  "server/apps/migration/src/main/java/Migration.java": backend,
  "server/apps/openapi-generator/src/main/java/Generator.java": backend,
  "server/apps/worker/src/main/java/Worker.java": backend,
  "server/modules/audit/src/main/java/Audit.java": backend,
  "server/modules/database/src/main/java/Database.java": backend,
  "server/modules/foundation/core/src/main/java/Core.java": backend,
  "server/modules/foundation/spring/src/main/java/Spring.java": backend,
  "server/modules/identity/src/main/java/Identity.java": backend,
  "server/modules/internal/eav/src/main/java/Eav.java": backend,
  "server/modules/internal/jpa-query/src/main/java/JpaQuery.java": backend,
  "server/modules/query/src/main/java/Query.java": backend,
  "server/modules/internal/language/src/main/java/Compiler.java": ["authorization_performance", ...backend],
  "server/benchmarks/authorization/src/jmh/java/Benchmark.java": ["authorization_performance"],
  "server/modules/ticket/build.gradle.kts": ["authorization_performance", ...backend],
  "server/gradle/libs.versions.toml": ["authorization_performance", ...backend],
  "server/settings.gradle.kts": ["authorization_performance", ...backend],
  "server/build.gradle.kts": ["authorization_performance", ...backend],
  "server/gradle/wrapper/gradle-wrapper.properties": ["authorization_performance", ...backend],
  "server/build-logic/src/main/java/Plugin.java": ["authorization_performance", ...backend],
  "server/modules/new/src/main/java/New.java": ["authorization_performance", ...backend],
  "client/apps/web/src/page.tsx": ["client", "kubernetes_integration", "ui_visual"],
  "client/apps/authorization/src/page.tsx": ["client", "kubernetes_integration", "server", "ui_visual"],
  ".github/workflows/client.yaml": ["aidlc", "client", "server", "yaml", "ui_visual"],
  ".github/workflows/server.yaml": ["aidlc", "authorization_performance", "qodana", "server", "yaml"],
  ".github/workflows/kubernetes-integration.yaml": ["aidlc", "kubernetes_integration", "yaml"],
  ".github/workflows/formatting.yaml": ["aidlc", "yaml"],
  ".github/aidlc/checkpoint.mjs": ["aidlc"],
  ".github/docker-bake.integration.hcl": ["kubernetes_integration"],
  ".github/dependabot.yml": ["yaml"],
  "scripts/versioning/version.test.mjs": [],
  "docs/engineering/ci-runbook.md": ["aidlc", "markdown"],
  ".changes/fragments/maintenance-test.yaml": ["yaml"],
  ".github/ci/filters.yaml": "full",
  ".github/workflows/ci.yaml": "full",
  ".github/workflows/version.yaml": "full",
  ".github/workflows/release.yaml": "full",
  ".github/workflows/new.yaml": "full",
  ".github/unknown.json": "full",
  "scripts/versioning/release.mjs": "full",
  "scripts/new.mjs": "full",
  ".changes/releases/v1.0.0.md": "full",
  "mise.lock": "full",
  VERSION: "full",
  "unknown.bin": "full",
};

function prepare() {
  const directory = mkdtempSync(join(process.env.GITHUB_WORKSPACE, ".ci-filter-fixture-"));
  const git = (...args) => execFileSync("git", ["-C", directory, ...args], { encoding: "utf8" }).trim();
  git("init", "--quiet");
  git("config", "user.name", "CI fixture");
  git("config", "user.email", "ci-fixture@example.invalid");
  git("commit", "--quiet", "--allow-empty", "-m", "Base");
  const base = git("rev-parse", "HEAD");
  for (const path of Object.keys(fixtures)) {
    const file = join(directory, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, "fixture\n");
  }
  git("add", "--all");
  git("commit", "--quiet", "-m", "Change fixtures");
  const head = git("rev-parse", "HEAD");
  appendFileSync(process.env.GITHUB_OUTPUT, `directory=${basename(directory)}\nbase=${base}\nhead=${head}\n`);
}

function verify() {
  const outputs = JSON.parse(process.env.FILTER_FIXTURE_OUTPUTS);
  const names = ["all", "shared", ...checks.filter((check) => check !== "formatting")];
  const matches = Object.fromEntries(names.map((name) => [name, JSON.parse(outputs[`${name}_files`])]));
  assert.deepEqual([...matches.all].sort(), Object.keys(fixtures).sort(), "Fixture Git evidence");
  const base = "a".repeat(40);
  const head = "b".repeat(40);
  const plan = (paths) => {
    const evidence = changeEvidence("push", { before: base, after: head }, (command) => {
      if (command === "rev-parse") return head;
      if (command === "merge-base") return base;
      return paths.join("\0") + "\0";
    });
    const filtered = Object.fromEntries(
      names.map((name) => [name, JSON.stringify(matches[name].filter((path) => paths.includes(path)))]),
    );
    return planFromFilters(evidence, "success", filtered).selected;
  };
  const selected = (expected) =>
    expected === "full" ? checks : checks.filter((check) => ["formatting", "version", ...expected].includes(check));
  for (const [path, expected] of Object.entries(fixtures)) {
    assert.deepEqual(plan([path]), selected(expected), path);
  }
  assert.deepEqual(
    plan(["server/modules/ticket/src/main/java/Ticket.java", "client/apps/web/src/page.tsx"]),
    selected([...backend, "client", "ui_visual"]),
    "Mixed independent server and client changes",
  );
  assert.deepEqual(
    plan([
      "server/modules/ticket/src/main/java/Ticket.java",
      "server/benchmarks/authorization/src/jmh/java/Benchmark.java",
    ]),
    selected([...backend, "authorization_performance"]),
    "Mixed independent source and benchmark inputs",
  );
  assert.deepEqual(
    plan(["server/modules/ticket/src/main/java/Ticket.java", "unknown.bin"]),
    checks,
    "Mixed known and unknown inputs fail closed",
  );
  console.log(`Verified ${Object.keys(fixtures).length} actual matcher fixtures and mixed changes.`);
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
