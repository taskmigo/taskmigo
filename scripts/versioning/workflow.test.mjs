import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";

const workflows = new URL("../../.github/workflows/", import.meta.url);

test("Prepare Release invokes the repository CLI for remote preparation", () => {
  const workflow = readFileSync(new URL("prepare-release.yaml", workflows), "utf8");
  assert.match(workflow, /pnpm run repo version prepare-pr\b/);
  assert.match(workflow, /refresh:\s*\n\s+description:[^\n]+\n\s+type: boolean\n\s+default: false/);
  assert.match(workflow, /--refresh="\$REFRESH"/);
});

test("workflows do not invoke versioning implementation modules directly with Node", () => {
  for (const file of readdirSync(workflows).filter((name) => /\.ya?ml$/.test(name))) {
    const workflow = readFileSync(new URL(file, workflows), "utf8");
    assert.doesNotMatch(
      workflow,
      /\bnode\s+["']?(?:\.\/)?scripts\/versioning\//,
      file + " must use the repository CLI rather than a versioning implementation module",
    );
  }
});

test("Dependabot uses Conventional Commits for every configured ecosystem", () => {
  const config = readFileSync(new URL("../../.github/dependabot.yml", import.meta.url), "utf8");
  const ecosystems = config.split(/\n  - package-ecosystem: /).slice(1);
  assert.equal(ecosystems.length, 3);
  for (const ecosystem of ecosystems) {
    assert.match(ecosystem, /commit-message:\s*\n\s+prefix: build\n\s+include: scope/);
  }
});

test("root tooling workflows use frozen pnpm installs", () => {
  for (const file of ["formatting.yaml", "version.yaml", "prepare-release.yaml", "release.yaml"]) {
    const workflow = readFileSync(new URL(file, workflows), "utf8");
    assert.match(workflow, /pnpm install --frozen-lockfile --ignore-scripts/);
    assert.doesNotMatch(workflow, /\\bnpm\\s+(?:ci|install|run)\\b/);
  }
});

test("[#745] the component test job limits its browser workers in a way that Vitest applies", () => {
  const workflow = readFileSync(new URL("client.yaml", workflows), "utf8");
  const step = workflow.split(/\n\s+- name: /).find((text) => text.startsWith("Run component tests\n"));
  assert.match(step, /\n\s+VITEST_MAX_WORKERS: 2\n/);
  assert.doesNotMatch(step, /--maxWorkers/);
  // Two pages for each browser fill the four CPUs, so a modern part runs at most two browsers at once.
  const parts = workflow.split("- browsers: ").filter((text) => text.startsWith("modern "));
  assert.deepEqual(
    parts.map((text) => [...text.matchAll(/(chromium|firefox|webkit)-\*/g)].map(([project]) => project)),
    [["chromium-*"], ["firefox-*", "webkit-*"]],
  );
});
