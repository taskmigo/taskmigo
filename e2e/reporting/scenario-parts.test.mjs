import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, matchesGlob } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { scenarioPart, scenarioParts } from "#/scenario-parts.ts";

const tests = fileURLToPath(new URL("../tests/", import.meta.url));
const workflow = readFileSync(new URL("../../.github/workflows/ci-verification.yaml", import.meta.url), "utf8");
const specs = readdirSync(tests, { recursive: true })
  .filter((path) => /\.(spec|test)\.[cm]?[jt]sx?$/.test(path))
  .map((path) => join(tests, path));

function selected({ testIgnore = [], testMatch }, files = specs) {
  const matches = (path, globs) => globs.some((glob) => matchesGlob(path, glob));
  return files.filter((path) => (!testMatch || matches(path, testMatch)) && !matches(path, testIgnore));
}

test("every test file belongs to exactly one part", () => {
  const parts = Object.keys(scenarioParts).map((name) => selected(scenarioPart(name)));
  assert.ok(parts.every((part) => part.length > 0));
  assert.deepEqual(parts.flat().sort(), [...specs].sort());
  assert.deepEqual(selected(scenarioPart(undefined)), specs);
  for (const name of ["load.test.ts", "nested/load.spec.mts"]) {
    const path = join(tests, "performance", name);
    assert.deepEqual(
      [selected(scenarioPart("isolated"), [path]), selected(scenarioPart("scenarios"), [path])],
      [[path], []],
    );
  }
  assert.throws(() => scenarioPart("unknown"), /Unknown E2E part/);
});

test("each environment runs every scenario exactly once", () => {
  const environments = [...workflow.matchAll(/^ {6}parts: (?:'(.+)'|\|\n((?: {8}.+\n)+))/gm)];
  assert.equal(environments.length, 2);
  for (const [, line, block] of environments) {
    const rows = JSON.parse(line ?? block);
    assert.equal(new Set(rows.map(({ name }) => name)).size, rows.length);
    // No smoke scenario measures time or stops pods, and each runs once in an environment.
    const smoke = rows.filter((row) => row.smoke);
    assert.equal(smoke.length, 1);
    assert.notEqual(smoke[0].part, "isolated");
    const parts = rows.some(({ part }) => part) ? Object.keys(scenarioParts) : [""];
    assert.deepEqual([...new Set(rows.map(({ part }) => part))].sort(), parts.sort());
    for (const part of parts) {
      const shards = rows.filter((row) => row.part === part).map(({ shard }) => shard);
      assert.deepEqual(
        shards,
        shards.map((_, index) => index + 1 + "/" + shards.length),
      );
    }
  }
});
