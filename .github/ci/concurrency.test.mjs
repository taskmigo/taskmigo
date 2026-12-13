import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const ci = readFileSync(new URL("../workflows/ci.yaml", import.meta.url), "utf8");

test("CI owns concurrency for reusable verification workflows", () => {
  assert.match(
    ci,
    /\nconcurrency:\n  group: ci-\$\{\{ github\.event\.pull_request\.number \|\| github\.run_id \}\}\n  cancel-in-progress: \$\{\{ github\.event_name == 'pull_request' \}\}\n/,
  );

  const calls = [...ci.matchAll(/^\s+uses: \.\/\.github\/workflows\/([^\s]+\.ya?ml)\s*$/gm)];
  assert.ok(calls.length > 0, "CI must call reusable verification workflows");

  for (const [, filename] of calls) {
    const workflow = readFileSync(new URL(`../workflows/${filename}`, import.meta.url), "utf8");
    assert.doesNotMatch(
      workflow,
      /^\s*["']?concurrency["']?\s*:/m,
      `${filename} must not compete with the caller's concurrency group`,
    );
  }
});
