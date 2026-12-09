import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";

const workflows = new URL("../../.github/workflows/", import.meta.url);

test("Prepare Release invokes the repository CLI for remote preparation", () => {
  const workflow = readFileSync(new URL("prepare-release.yaml", workflows), "utf8");
  assert.match(workflow, /npm run repo -- version prepare-pr\b/);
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

test("Dependabot changelog uses trusted base tooling and preserves the Version gate", () => {
  const workflow = readFileSync(new URL("dependabot-changelog.yaml", workflows), "utf8");
  assert.match(workflow, /pull_request_target:\s*\n\s+branches: \[next\]/);
  assert.match(workflow, /github\.event\.pull_request\.user\.login == 'dependabot\[bot\]'/);
  assert.match(workflow, /github\.event\.pull_request\.head\.repo\.full_name == github\.repository/);
  assert.match(workflow, /ref: \$\{\{ github\.event\.pull_request\.base\.sha \}\}/);
  assert.match(workflow, /persist-credentials: false/);
  assert.doesNotMatch(workflow, /git (?:checkout|switch|reset|worktree)\b/);
  assert.match(workflow, /npm ci --ignore-scripts/);
  assert.match(workflow, /npm run --silent repo -- changelog new --interactive=false --kind maintenance/);
  assert.match(workflow, /git diff --quiet "\$BASE_SHA" "\$HEAD_SHA" -- \.changes\/fragments/);
  assert.match(workflow, /git read-tree "\$HEAD_SHA"/);
  assert.match(workflow, /git commit-tree "\$tree" -p "\$HEAD_SHA"/);
  assert.match(workflow, /\[dependabot skip\]/);
  assert.match(workflow, /changelog preview-pr --base "\$BASE_SHA" --head "\$candidate"/);
  assert.match(workflow, /git push --force-with-lease="\$remote_ref:\$HEAD_SHA"/);
  assert.doesNotMatch(workflow, /gh pr (?:merge|review)\b/);
});
