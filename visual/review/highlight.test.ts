import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import sharp from "sharp";

import { createDiagnostics, regions } from "./highlight.ts";

test("groups adjacent red markers, preserves distant changes and ignores yellow markers", () => {
  const width = 256;
  const height = 128;
  const data = Buffer.alloc(width * height * 4, 255);
  for (const [x, y] of [
    [0, 0],
    [32, 0],
    [255, 127],
  ] as const) {
    data.set([255, 0, 0, 255], (y * width + x) * 4);
  }
  data.set([255, 255, 0, 255], (width * 80 + 100) * 4);
  const boxes = regions(data, width, height);
  assert.deepEqual(boxes, [
    { left: 0, top: 0, width: 45, height: 13 },
    { left: 243, top: 115, width: 13, height: 13 },
  ]);
  assert.deepEqual(regions(Buffer.from([255, 255, 0, 255]), 1, 1), []);
});

test("bounds rectangle count without discarding distant markers", () => {
  const width = 1024;
  const height = 64;
  const data = Buffer.alloc(width * height * 4, 255);
  for (let x = 0; x < width; x += 64) {
    data.set([255, 0, 0, 255], x * 4);
  }
  const boxes = regions(data, width, height);
  assert.equal(boxes.length, 12);
  for (let x = 0; x < width; x += 64) {
    assert.ok(boxes.some((box) => x >= box.left && x < box.left + box.width && box.top === 0));
  }
});

test("creates only the highlighted diagnostic PNG without modifying source images", async () => {
  const root = mkdtempSync(join(tmpdir(), "visual-highlight-"));
  try {
    const width = 64;
    const height = 64;
    const data = Buffer.alloc(width * height * 4, 255);
    const before = await sharp(data, { raw: { width, height, channels: 4 } })
      .webp({ lossless: true })
      .toBuffer();
    data.set([255, 0, 0, 255], 0);
    const after = await sharp(data, { raw: { width, height, channels: 4 } })
      .webp({ lossless: true })
      .toBuffer();
    const diff = await sharp(data, { raw: { width, height, channels: 4 } })
      .png()
      .toBuffer();
    const original = Buffer.from(after);
    const output = join(root, "diagnostic");
    assert.equal(await createDiagnostics(before, after, diff, output), true);
    assert.deepEqual(after, original);
    assert.deepEqual(readdirSync(root), ["diagnostic-highlighted.png"]);
    const differentSize = await sharp({ create: { width: 1, height: 1, channels: 3, background: "white" } })
      .png()
      .toBuffer();
    assert.equal(await createDiagnostics(differentSize, after, diff, output), false);
    const highlighted = await sharp(output + "-highlighted.png").metadata();
    assert.equal(highlighted.width, width);
    assert.equal(highlighted.height, height);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
