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
  // Since Vitest 5 the command-line option limits browser projects too. The variable would override it silently.
  assert.match(step, /\n\s+run: pnpm test .* --maxWorkers=\$\{\{ matrix\.workers \}\}(\n|$)/);
  assert.doesNotMatch(step, /VITEST_MAX_WORKERS/);
  // The browsers that run at once share the pages, so two pages for each of them fill the four CPUs.
  const parts = workflow
    .split("- browsers: ")
    .slice(1)
    .map((text) => [
      text.slice(0, text.indexOf("\n")),
      Number(text.match(/\n\s+workers: (\d+)/)?.[1]),
      [...text.split(/\n    env:/)[0].matchAll(/(chromium|firefox|webkit)-\*/g)].map(([project]) => project),
    ]);
  assert.deepEqual(parts, [
    ["Chromium 125", 4, ["chromium-*"]],
    ["Firefox 137", 4, ["firefox-*"]],
    ["WebKit 17.4", 4, ["webkit-*"]],
    ["modern Chromium", 4, ["chromium-*"]],
    ["modern Firefox", 4, ["firefox-*"]],
    ["modern WebKit", 4, ["webkit-*"]],
  ]);
});
