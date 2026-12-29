import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import { expect, test } from "@playwright/test";

import { isLosslessWebp } from "./lossless-webp.ts";

const baselineDirectory =
  process.env["VISUAL_COMPARISON_BASELINES"] ?? fileURLToPath(new URL("../../docs/design/", import.meta.url));
const candidateDirectory =
  process.env["VISUAL_COMPARISON_CANDIDATES"] ?? fileURLToPath(new URL("../results/candidates/", import.meta.url));

function inventory(root: string) {
  const names: string[] = [];
  for (const group of ["screens", "components"]) {
    const directory = join(root, group);
    if (!existsSync(directory)) continue;
    for (const entry of readdirSync(directory, { recursive: true, withFileTypes: true })) {
      if (entry.isDirectory()) continue;
      const name = relative(root, join(entry.parentPath, entry.name));
      assert(entry.isFile(), `Not a regular snapshot file: ${name}`);
      names.push(name);
    }
  }
  return names;
}

const candidates = inventory(candidateDirectory);
const names = [...new Set([...inventory(baselineDirectory), ...candidates])].sort();

test("candidate inventory is not empty", () => {
  expect(candidates.length).toBeGreaterThan(0);
});

for (const name of names) {
  test(name, () => {
    assert(name.endsWith(".webp"), `Non-WebP snapshot: ${name}`);
    const candidatePath = join(candidateDirectory, name);
    const baselinePath = join(baselineDirectory, name);
    assert(existsSync(candidatePath), `Missing candidate: ${name}`);
    const candidate = readFileSync(candidatePath);
    assert(isLosslessWebp(candidate), `Not a static lossless WebP candidate: ${name}`);
    if (existsSync(baselinePath)) {
      assert(isLosslessWebp(readFileSync(baselinePath)), `Not a static lossless WebP baseline: ${name}`);
    }
    expect(candidate).toMatchSnapshot(name.split("/"), { threshold: 0, maxDiffPixels: 0 });
  });
}
