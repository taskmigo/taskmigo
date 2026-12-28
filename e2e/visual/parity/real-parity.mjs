import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

import { reproduceChanged } from "#/visual/reproduce-changed.mjs";
import { prepare } from "#/visual/review-report.mjs";

const e2e = fileURLToPath(new URL("../../", import.meta.url));
const canonical = fileURLToPath(new URL("../../../docs/design/", import.meta.url));
const candidates = join(e2e, "visual-results", "candidates");
const evidence = join(e2e, "visual-results", "real-parity");
const cli = join(e2e, "node_modules", "@playwright", "test", "cli.js");
const nativeConfig = join(e2e, "playwright.visual.config.ts");
const offlineConfig = fileURLToPath(new URL("../comparison/playwright.config.mjs", import.meta.url));

const changedPixel = "screens/home/desktop-light";
const changedDimensions = "screens/home/tablet-landscape-light";
const missingBaseline = "screens/home/large-desktop-light";

function fingerprint(root) {
  const entries = [];
  for (const group of ["screens", "components"]) {
    const directory = join(root, group);
    if (!existsSync(directory)) continue;
    for (const entry of readdirSync(directory, { recursive: true, withFileTypes: true })) {
      if (entry.isDirectory()) continue;
      assert(entry.isFile());
      const path = join(entry.parentPath, entry.name);
      const digest = createHash("sha256").update(readFileSync(path)).digest("hex");
      entries.push([relative(root, path), digest]);
    }
  }
  return Object.fromEntries(entries.sort(([a], [b]) => a.localeCompare(b)));
}

async function changeOnePixel(path) {
  const { data, info } = await sharp(readFileSync(path)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info;
  assert.equal(channels, 4);
  let position;
  for (let y = 2; y < height - 2 && position === undefined; y++) {
    for (let x = 2; x < width - 2; x++) {
      const offset = (y * width + x) * channels;
      const center = data.subarray(offset, offset + channels);
      if (center[3] !== 255) continue;
      const neighbors = [-1, 0, 1].every((dy) =>
        [-1, 0, 1].every((dx) => {
          const index = offset + (dy * width + dx) * channels;
          return center.equals(data.subarray(index, index + channels));
        }),
      );
      if (neighbors) {
        position = offset;
        break;
      }
    }
  }
  assert.notEqual(position, undefined, "No opaque flat region for a deterministic pixel change");
  const value = data[position] > 127 ? 0 : 255;
  data.fill(value, position, position + 3);
  const changed = await sharp(data, { raw: { width, height, channels } }).webp({ lossless: true }).toBuffer();
  writeFileSync(path, changed);
}

function run(name, config, baselineDirectory, args = []) {
  const output = join(evidence, name);
  mkdirSync(output, { recursive: true });
  const reportPath = join(output, "report.json");
  const started = performance.now();
  const result = spawnSync(
    process.execPath,
    [cli, "test", "--config", config, "--update-snapshots=none", "--reporter=list,json", ...args],
    {
      cwd: e2e,
      env: {
        ...process.env,
        VISUAL_CANDIDATE_DIR: baselineDirectory,
        VISUAL_OUTPUT_DIR: join(output, "test-results"),
        VISUAL_COMPARISON_BASELINES: baselineDirectory,
        VISUAL_COMPARISON_CANDIDATES: candidates,
        VISUAL_COMPARISON_OUTPUT: join(output, "test-results"),
        PLAYWRIGHT_JSON_OUTPUT_FILE: reportPath,
      },
      stdio: "inherit",
      timeout: 240_000,
    },
  );
  assert.equal(result.error, undefined);
  const report = JSON.parse(readFileSync(reportPath, "utf8"));
  assert.equal(report.errors.length, 0, JSON.stringify(report.errors));
  return { output, status: result.status, report, stats: report.stats, seconds: (performance.now() - started) / 1000 };
}

function review(run, baselines, expected) {
  const candidateCopy = join(run.output, "candidates");
  cpSync(candidates, candidateCopy, { recursive: true });
  try {
    const metadata = prepare(run.output, join(run.output, "review"), {
      canonical: baselines,
      planned: [],
      capture: "success",
      comparison: "failure",
    });
    assert.equal(metadata.inventory.length, expected);
    for (const row of metadata.inventory) {
      if (row.key === changedPixel || row.key === changedDimensions) {
        assert.equal(row.status, "Changed", row.key);
        for (const kind of ["expected", "actual", "diff"]) {
          assert(row.images[kind], `Missing ${kind} for ${row.key}`);
        }
        assert(row.candidate, `Missing candidate for ${row.key}`);
        if (row.key === changedPixel) assert.equal(row.changedPixels, 1);
      } else if (row.key === missingBaseline) {
        assert.equal(row.status, "New");
        assert(row.candidate);
      } else {
        assert.equal(row.status, "Unchanged", row.key);
      }
    }
    return Object.fromEntries(metadata.inventory.map((row) => [row.key, row.status]));
  } finally {
    rmSync(candidateCopy, { recursive: true, force: true });
  }
}

const canonicalBefore = fingerprint(canonical);
const candidatesBefore = fingerprint(candidates);
const count = Object.keys(canonicalBefore).length;
assert(count > 0);
assert.deepEqual(Object.keys(candidatesBefore), Object.keys(canonicalBefore));
assert(!existsSync(evidence), "Remove previous real-parity output before running the experiment");

const root = mkdtempSync(join(tmpdir(), "taskmigo-real-parity-"));
try {
  const baselines = join(root, "baselines");
  mkdirSync(baselines);
  for (const group of ["screens", "components"]) {
    if (existsSync(join(canonical, group))) cpSync(join(canonical, group), join(baselines, group), { recursive: true });
  }
  await changeOnePixel(join(baselines, changedPixel + ".webp"));
  const dimensionPath = join(baselines, changedDimensions + ".webp");
  const original = readFileSync(dimensionPath);
  const { width, height } = await sharp(original).metadata();
  assert(width > 1 && height > 0);
  const resized = await sharp(original)
    .extract({ left: 0, top: 0, width: width - 1, height })
    .webp({ lossless: true })
    .toBuffer();
  writeFileSync(dimensionPath, resized);
  rmSync(join(baselines, missingBaseline + ".webp"));
  const perturbed = fingerprint(baselines);

  const capture = JSON.parse(readFileSync(join(e2e, "visual-results", "capture-report.json"), "utf8"));
  assert.equal(capture.errors.length, 0);
  assert.equal(capture.stats.unexpected, 0);
  assert.equal(capture.stats.flaky, 0);
  assert.equal(capture.stats.skipped, 0);
  const native = run("native", nativeConfig, baselines);
  const offline = run("browserless", offlineConfig, baselines);
  assert.equal(native.status, 1);
  assert.equal(offline.status, 1);
  assert.equal(native.stats.unexpected, 3);
  assert.equal(native.stats.expected, capture.stats.expected - 3);
  assert.equal(offline.stats.unexpected, 3);
  assert.equal(offline.stats.expected, count - 2);
  assert.deepEqual(review(native, baselines, count), review(offline, baselines, count));
  assert.deepEqual(fingerprint(baselines), perturbed);

  const reproduction = reproduceChanged(capture, offline.report, (selection) => {
    assert.ok(selection, "Real mismatch must select exact native owners without falling back");
    assert.deepEqual(selection.lines, [
      "[desktop-light] › screens.visual.spec.ts › Home",
      "[large-desktop-light] › screens.visual.spec.ts › Home",
      "[tablet-landscape-light] › screens.visual.spec.ts › Home",
    ]);
    const list = join(root, "selection.txt");
    writeFileSync(list, selection.lines.join("\n") + "\n");
    return run("reproduction", nativeConfig, candidates, ["--test-list", list]);
  });
  assert.equal(reproduction.status, 0);
  assert.equal(reproduction.stats.expected, 3);

  // Corrupt only the disposable report, not the canonical capture evidence.
  const incomplete = { ...capture, errors: [{ message: "Synthetic incomplete capture report" }] };
  const fallback = reproduceChanged(incomplete, offline.report, (selection) => {
    assert.equal(selection, null, "Incomplete evidence must invoke full reproduction");
    return run("fallback", nativeConfig, candidates);
  });
  assert.equal(fallback.status, 0);
  assert.equal(fallback.stats.expected, capture.stats.expected);
  const summary = {
    snapshots: count,
    native: { seconds: native.seconds, stats: native.stats },
    browserless: { seconds: offline.seconds, stats: offline.stats },
    reproduction: { seconds: reproduction.seconds, stats: reproduction.stats },
    fallback: { seconds: fallback.seconds, stats: fallback.stats },
    changed: [changedPixel, changedDimensions],
    missing: missingBaseline,
  };
  writeFileSync(join(evidence, "summary.json"), JSON.stringify(summary, null, 2) + "\n");
  console.log(JSON.stringify(summary, null, 2));
} finally {
  rmSync(root, { recursive: true, force: true });
  assert.deepEqual(fingerprint(canonical), canonicalBefore, "Canonical baseline bytes changed");
  assert.deepEqual(fingerprint(candidates), candidatesBefore, "Original candidate bytes changed");
}
