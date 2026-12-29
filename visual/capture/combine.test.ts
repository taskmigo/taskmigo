import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test, type TestContext } from "node:test";

import { combineCaptures } from "./combine.ts";

function fixture(t: TestContext, files: string[]) {
  const root = mkdtempSync(join(tmpdir(), "taskmigo-captures-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const file of files) {
    mkdirSync(dirname(join(root, "captures", file)), { recursive: true });
    writeFileSync(join(root, "captures", file), file);
  }
  const merged: (string | string[])[] = [];
  const combine = () =>
    combineCaptures({
      captures: join(root, "captures"),
      results: join(root, "results"),
      mergeReports: (blobs, output) => merged.push(readdirSync(blobs).sort(), output),
    });
  return { combine, merged, results: join(root, "results") };
}

test("shards form one inventory and one report", (t) => {
  const { combine, merged, results } = fixture(t, [
    "visual-capture-1/blob-report/capture-1.zip",
    "visual-capture-1/results/candidates/screens/login/desktop-light.webp",
    "visual-capture-1/results/capture-operations.json",
    "visual-capture-2/blob-report/capture-2.zip",
    "visual-capture-2/results/candidates/screens/login/mobile-light.webp",
  ]);

  assert.deepEqual(combine(), ["visual-capture-1", "visual-capture-2"]);
  assert.deepEqual(readdirSync(join(results, "candidates/screens/login")).sort(), [
    "desktop-light.webp",
    "mobile-light.webp",
  ]);
  assert.deepEqual(merged, [["capture-1.zip", "capture-2.zip"], join(results, "capture-report.json")]);
  assert.match(
    readFileSync(join(results, "capture-shards/visual-capture-1/capture-operations.json"), "utf8"),
    /^visual-capture-1/,
  );
});

test("a screenshot from two shards is an error, never a silent overwrite", (t) => {
  const { combine } = fixture(t, [
    "visual-capture-1/results/candidates/screens/login/desktop-light.webp",
    "visual-capture-2/results/candidates/screens/login/desktop-light.webp",
  ]);
  assert.throws(combine, /EEXIST|already exists/);
});

test("captures that never started leave no report", (t) => {
  const { combine, merged, results } = fixture(t, []);
  assert.deepEqual(combine(), []);
  assert.deepEqual(merged, []);
  assert.equal(existsSync(join(results, "capture-report.json")), false);
});
