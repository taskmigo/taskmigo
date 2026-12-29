import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { isLosslessWebp } from "./lossless-webp.mjs";

const snapshot = readFileSync(new URL("../../docs/design/screens/home/desktop-light.webp", import.meta.url));

test("accepts a real lossless WebP snapshot", () => {
  assert.equal(isLosslessWebp(snapshot), true);
});

test("rejects non-WebP and truncated data", () => {
  assert.equal(isLosslessWebp(Buffer.from("not a WebP")), false);
  assert.equal(isLosslessWebp(snapshot.subarray(0, -1)), false);
});

test("rejects a lossy or animated image chunk", () => {
  for (const kind of ["VP8 ", "ANMF"]) {
    const altered = Buffer.from(snapshot);
    altered.write(kind, 12, "ascii");
    assert.equal(isLosslessWebp(altered), false);
  }
});
