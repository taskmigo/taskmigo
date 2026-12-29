import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import { isLosslessWebp } from "./lossless-webp.ts";

function snapshots(root: string) {
  const names: string[] = [];
  for (const group of ["screens", "components"]) {
    const directory = join(root, group);
    if (!existsSync(directory)) {
      continue;
    }
    for (const entry of readdirSync(directory, { recursive: true, withFileTypes: true })) {
      if (entry.isDirectory()) {
        continue;
      }
      const path = join(entry.parentPath, entry.name);
      const name = relative(root, path);
      assert(entry.isFile() && name.endsWith(".webp"), `Non-WebP snapshot: ${name}`);
      assert(isLosslessWebp(readFileSync(path)), `Not a static lossless WebP: ${name}`);
      names.push(name);
    }
  }
  return names.sort();
}

const canonical = snapshots(fileURLToPath(new URL("../../docs/design/", import.meta.url)));
const candidates = snapshots(fileURLToPath(new URL("../results/candidates/", import.meta.url)));
assert(candidates.length > 0, "No visual candidates were captured");
assert.deepEqual(canonical, candidates, "Canonical baseline paths must exactly match captured candidates");
console.log(`Verified ${canonical.length} lossless WebP snapshots and matching candidate paths.`);
