import { existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative } from "node:path";

import sharp from "sharp";

const tileSize = 32;
const maxRegions = 12;
const inputOptions = { limitInputPixels: 8_000_000 };

interface Bounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

// Group adjacent tiles containing Playwright's red markers, not a second pixel comparison.
export function regions(data: Uint8Array, width: number, height: number) {
  const columns = Math.ceil(width / tileSize);
  const tiles = new Map<number, Bounds>();
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const offset = (y * width + x) * 4;
      if (data[offset] !== 255 || data[offset + 1] !== 0 || data[offset + 2] !== 0 || data[offset + 3] !== 255) {
        continue;
      }
      const key = Math.floor(y / tileSize) * columns + Math.floor(x / tileSize);
      const tile = tiles.get(key) ?? { left: x, top: y, right: x, bottom: y };
      tile.left = Math.min(tile.left, x);
      tile.top = Math.min(tile.top, y);
      tile.right = Math.max(tile.right, x);
      tile.bottom = Math.max(tile.bottom, y);
      tiles.set(key, tile);
    }
  }

  const merge = (first: Bounds, second: Bounds): Bounds => ({
    left: Math.min(first.left, second.left),
    top: Math.min(first.top, second.top),
    right: Math.max(first.right, second.right),
    bottom: Math.max(first.bottom, second.bottom),
  });
  const groups: Bounds[] = [];
  for (const [start, tile] of tiles) {
    let bounds = tile;
    tiles.delete(start);
    const queue = [start];
    for (let key = queue.pop(); key !== undefined; key = queue.pop()) {
      const row = Math.floor(key / columns);
      const column = key % columns;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nextColumn = column + dx;
          if (nextColumn < 0 || nextColumn >= columns || row + dy < 0) continue;
          const next = (row + dy) * columns + nextColumn;
          const tile = tiles.get(next);
          if (!tile) continue;
          bounds = merge(bounds, tile);
          tiles.delete(next);
          queue.push(next);
        }
      }
    }
    groups.push(bounds);
  }
  // Preserve every marker even if the number of independent regions is large.
  if (groups.length > maxRegions) {
    groups.splice(maxRegions - 1, groups.length, groups.slice(maxRegions - 1).reduce(merge));
  }
  return groups.map((box) => {
    const left = Math.max(0, box.left - 12);
    const top = Math.max(0, box.top - 12);
    const right = Math.min(width, box.right + 13);
    const bottom = Math.min(height, box.bottom + 13);
    return { left, top, width: right - left, height: bottom - top };
  });
}

export async function createDiagnostics(before: Buffer, after: Buffer, diff: Buffer, output: string) {
  const { data, info } = await sharp(diff, inputOptions)
    .toColourspace("srgb")
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const sizes = await Promise.all([before, after].map((source) => sharp(source, inputOptions).metadata()));
  if (sizes.some((size) => size.width !== width || size.height !== height)) return false;
  const boxes = regions(data, width, height);
  if (!boxes.length) return false;
  mkdirSync(dirname(output), { recursive: true });
  const outlines = boxes.map((box) => {
    const x = box.left + 1;
    const y = box.top + 1;
    const w = Math.max(1, box.width - 2);
    const h = Math.max(1, box.height - 2);
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#ff0000" stroke-width="3"/>`;
  });
  const overlay = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${outlines.join("")}</svg>`,
  );
  await sharp(after, inputOptions)
    .composite([{ input: overlay }])
    .png()
    .toFile(output + "-highlighted.png");
  return true;
}

export async function generateDiagnostics(evidence: string) {
  const root = join(evidence, "test-results");
  if (!existsSync(root)) return;
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    const [, ...parts] = relative(root, path).split("/");
    const name = parts.join("/");
    if (!/^(?:screens|components)\/[a-z0-9-]+\/[a-z0-9-]+-diff\.webp$/.test(name)) continue;
    const key = name.slice(0, -10);
    const before = path.slice(0, -10) + "-expected.webp";
    const after = path.slice(0, -10) + "-actual.webp";
    if (!existsSync(before) || !existsSync(after)) continue;
    try {
      const inputs = [readFileSync(before), readFileSync(after), readFileSync(path)] as const;
      if (inputs.some((bytes) => bytes.length > 10 * 1024 * 1024)) continue;
      await createDiagnostics(...inputs, join(evidence, "diagnostics", key));
    } catch (error) {
      console.warn("Unable to create optional visual diagnostics for " + key + ":", error);
    }
  }
}

if (import.meta.main) {
  const evidence = process.argv[2];
  if (!evidence) throw new Error("Usage: highlight.ts <evidence>");
  await generateDiagnostics(evidence);
}
