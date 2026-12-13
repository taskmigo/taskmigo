import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const ci = readFileSync(new URL("../workflows/ci.yaml", import.meta.url), "utf8");
const ignored = "github.event.action == 'edited' && github.event.changes.base == null";
const relevant = "github.event.action != 'edited' || github.event.changes.base != null";
const expression = (value) => "$" + "{{ " + value + " }}";
const ignoredPrefix = expression(ignored + " && 'Ignored / ' || ''");

test("CI owns concurrency for reusable verification workflows", () => {
  const group =
    ignored + " && format('metadata-{0}', github.run_id) || github.event.pull_request.number || github.run_id";
  assert.ok(ci.includes("  group: ci-" + expression(group)));
  assert.ok(
    ci.includes("  cancel-in-progress: " + expression("github.event_name == 'pull_request' && (" + relevant + ")")),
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

test("metadata-only edits cannot cancel real CI or publish its required check names", () => {
  assert.ok(ci.includes("types: [opened, reopened, synchronize, edited, ready_for_review, converted_to_draft]"));
  assert.ok(ci.includes("    name: " + ignoredPrefix + "Change impact\n    if: " + expression(relevant)));
  assert.ok(
    ci.includes("    name: " + ignoredPrefix + "CI gate\n    if: " + expression("always() && (" + relevant + ")")),
  );

  const names = [...ci.matchAll(/^    name: (.+)$/gm)].map(([, name]) => name);
  assert.ok(names.length > 2);
  for (const name of names) assert.ok(name.startsWith(ignoredPrefix), name);

  const calls = [...ci.matchAll(/^  ([a-z_]+):\n    name: .*\n    needs: plan\n    if: (.+)$/gm)];
  assert.equal(calls.length, names.length - 2);
  for (const [, , condition] of calls) {
    assert.ok(condition.startsWith("$" + "{{ needs.plan.result == 'success' && "));
  }
});
