import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

import { prepare } from "#/visual/review-report.mjs";

async function image(width = 8, height = 8, changed = false) {
  const pixels = Buffer.alloc(width * height * 3, 255);
  if (changed) pixels.fill(0, 0, 3);
  return sharp(pixels, { raw: { width, height, channels: 3 } })
    .webp({ lossless: true })
    .toBuffer();
}

test("browserless native comparison preserves failures, attachments and baseline bytes", async () => {
  const root = mkdtempSync(join(tmpdir(), "taskmigo-visual-comparison-"));
  try {
    const baselines = join(root, "baselines");
    const candidates = join(root, "candidates");
    for (const directory of [baselines, candidates]) mkdirSync(join(directory, "screens"), { recursive: true });
    const original = await image();
    const changed = await image(8, 8, true);
    const resized = await image(9, 8);
    const cases = [
      ["match.webp", original, original],
      ["pixel.webp", original, changed],
      ["dimensions.webp", original, resized],
      ["missing-baseline.webp", undefined, original],
      ["missing-candidate.webp", original, undefined],
      ["invalid.webp", original, Buffer.from("not a WebP")],
      ["invalid-baseline.webp", Buffer.from("not a WebP"), original],
      ["lossy.webp", original, await sharp(original).webp({ lossless: false }).toBuffer()],
      ["extra.txt", undefined, Buffer.from("unregistered")],
    ];
    for (const [name, baseline, candidate] of cases) {
      if (baseline) writeFileSync(join(baselines, "screens", name), baseline);
      if (candidate) writeFileSync(join(candidates, "screens", name), candidate);
    }
    const reportPath = join(root, "report.json");
    const result = spawnSync(
      process.execPath,
      [
        fileURLToPath(new URL("../../node_modules/@playwright/test/cli.js", import.meta.url)),
        "test",
        "--config",
        fileURLToPath(new URL("./playwright.config.mjs", import.meta.url)),
        "--update-snapshots=none",
        "--reporter=json",
      ],
      {
        env: {
          ...process.env,
          VISUAL_COMPARISON_BASELINES: baselines,
          VISUAL_COMPARISON_CANDIDATES: candidates,
          VISUAL_COMPARISON_OUTPUT: join(root, "results"),
          PLAYWRIGHT_JSON_OUTPUT_FILE: reportPath,
        },
        encoding: "utf8",
        timeout: 60_000,
      },
    );
    assert.equal(result.status, 1, result.error?.message ?? result.stderr ?? result.stdout);
    const report = JSON.parse(readFileSync(reportPath, "utf8"));
    const specs = report.suites.flatMap((suite) => suite.specs);
    assert.equal(specs.length, cases.length + 1);
    for (const [name, baseline] of cases) {
      const spec = specs.find((entry) => entry.title === `screens/${name}`);
      assert(spec, `Missing report for ${name}`);
      const outcome = spec.tests[0].results[0];
      assert.equal(outcome.status, name === "match.webp" ? "passed" : "failed", name);
      const attachments = outcome.attachments.map((attachment) => attachment.name);
      if (["pixel.webp", "dimensions.webp"].includes(name)) {
        for (const suffix of ["-expected", "-actual", "-diff"]) {
          assert(
            attachments.some((attachment) => attachment.includes(suffix)),
            `${name}: missing ${suffix}`,
          );
        }
      }
      if (name === "missing-baseline.webp") assert(attachments.some((attachment) => attachment.includes("-actual")));
      if (baseline) assert.deepEqual(readFileSync(join(baselines, "screens", name)), baseline);
    }
    assert.deepEqual(
      readdirSync(join(baselines, "screens")).sort(),
      cases
        .filter(([, baseline]) => baseline)
        .map(([name]) => name)
        .sort(),
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

function runComparison(root, name, baselines, candidates, { browser = false, unstable = false, update = "none" } = {}) {
  const output = join(root, name);
  mkdirSync(output, { recursive: true });
  const reportPath = join(output, "report.json");
  const result = spawnSync(
    process.execPath,
    [
      fileURLToPath(new URL("../../node_modules/@playwright/test/cli.js", import.meta.url)),
      "test",
      "--config",
      fileURLToPath(new URL(browser ? "../parity/playwright.config.mjs" : "./playwright.config.mjs", import.meta.url)),
      `--update-snapshots=${update}`,
      "--reporter=json",
    ],
    {
      env: {
        ...process.env,
        VISUAL_COMPARISON_BASELINES: baselines,
        VISUAL_COMPARISON_CANDIDATES: candidates,
        VISUAL_COMPARISON_OUTPUT: join(output, "test-results"),
        VISUAL_PARITY_UNSTABLE: unstable ? "1" : "0",
        PLAYWRIGHT_JSON_OUTPUT_FILE: reportPath,
      },
      encoding: "utf8",
      timeout: 60_000,
    },
  );
  assert.equal(result.error, undefined);
  const report = JSON.parse(readFileSync(reportPath, "utf8"));
  assert.equal(report.errors.length, 0, JSON.stringify(report.errors));
  return { output, status: result.status, specs: report.suites.flatMap((suite) => suite.specs) };
}

function assertOutcome(run, name, status) {
  const spec = run.specs.find((entry) => entry.title === name);
  assert(spec, `Missing report for ${name}`);
  const outcome = spec.tests[0].results[0];
  assert.equal(outcome.status, status, name);
  return outcome;
}

test("comparison requires a nonempty candidate inventory and accepts complete matching lossless pairs", async () => {
  const root = mkdtempSync(join(tmpdir(), "taskmigo-visual-inventory-"));
  try {
    const baselines = join(root, "baselines");
    const candidates = join(root, "candidates");
    for (const directory of [baselines, candidates]) mkdirSync(join(directory, "screens"), { recursive: true });
    const original = await image();
    const name = "screens/match.webp";
    writeFileSync(join(baselines, name), original);
    const empty = runComparison(root, "empty", baselines, candidates);
    assert.equal(empty.status, 1);
    assertOutcome(empty, "candidate inventory is not empty", "failed");
    assertOutcome(empty, name, "failed");

    writeFileSync(join(candidates, name), original);
    const matching = runComparison(root, "matching", baselines, candidates);
    assert.equal(matching.status, 0);
    assert.equal(matching.specs.length, 2);
    assertOutcome(matching, "candidate inventory is not empty", "passed");
    assertOutcome(matching, name, "passed");
    assert.deepEqual(readFileSync(join(baselines, name)), original);
    assert.deepEqual(readFileSync(join(candidates, name)), original);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("native browser and browserless verification agree on stable synthetic failures", async () => {
  const root = mkdtempSync(join(tmpdir(), "taskmigo-visual-parity-"));
  try {
    const candidates = join(root, "candidates");
    const baselines = join(root, "baselines");
    const capture = runComparison(root, "capture", candidates, candidates, { browser: true, update: "all" });
    assert.equal(capture.status, 0);
    cpSync(candidates, baselines, { recursive: true });
    const prefix = "screens/parity/desktop-light-";
    const pixelPath = join(baselines, prefix + "pixel.webp");
    const dimensionsPath = join(baselines, prefix + "dimensions.webp");
    const missingPath = join(baselines, prefix + "missing.webp");
    const pixel = await sharp(readFileSync(pixelPath)).ensureAlpha().raw().toBuffer();
    pixel.fill(0, 0, 3);
    const changed = await sharp(pixel, { raw: { width: 64, height: 64, channels: 4 } })
      .webp({ lossless: true })
      .toBuffer();
    writeFileSync(pixelPath, changed);
    const resized = await sharp(readFileSync(dimensionsPath))
      .resize(63, 64, { fit: "fill" })
      .webp({ lossless: true })
      .toBuffer();
    writeFileSync(dimensionsPath, resized);
    rmSync(missingPath);

    const native = runComparison(root, "native", baselines, candidates, { browser: true });
    const offline = runComparison(root, "offline", baselines, candidates);
    assert.equal(native.status, 1);
    assert.equal(offline.status, 1);
    for (const name of ["match", "pixel", "dimensions", "missing"]) {
      const key = prefix + name + ".webp";
      const status = name === "match" ? "passed" : "failed";
      for (const run of [native, offline]) {
        const outcome = assertOutcome(run, key, status);
        if (["pixel", "dimensions"].includes(name)) {
          for (const suffix of ["-expected", "-actual", "-diff"]) {
            assert(outcome.attachments.some((attachment) => attachment.name.includes(suffix)));
          }
        }
      }
    }
    for (const run of [native, offline]) {
      cpSync(candidates, join(run.output, "candidates"), { recursive: true });
      const review = prepare(run.output, join(run.output, "review"), {
        canonical: baselines,
        planned: [],
        capture: "success",
        comparison: "failure",
      });
      const statuses = Object.fromEntries(review.inventory.map((row) => [row.key, row.status]));
      assert.equal(statuses[prefix + "match"], "Unchanged");
      assert.equal(statuses[prefix + "pixel"], "Changed");
      assert.equal(statuses[prefix + "dimensions"], "Changed");
      assert.equal(statuses[prefix + "missing"], "New");
    }
    const reproduction = runComparison(root, "reproduce", candidates, candidates, { browser: true });
    assert.equal(reproduction.status, 0);
    assert.deepEqual(readFileSync(pixelPath), changed);
    assert.deepEqual(readFileSync(dimensionsPath), resized);
    assert.equal(existsSync(missingPath), false);

    const unstableDirectory = join(root, "unstable");
    const unstable = runComparison(root, "unstable-run", unstableDirectory, unstableDirectory, {
      browser: true,
      unstable: true,
      update: "all",
    });
    assert.equal(unstable.status, 1);
    const outcome = assertOutcome(unstable, "unstable screenshot", "failed");
    assert.match(JSON.stringify(outcome.errors), /stable screenshots/i);
    assert.equal(existsSync(join(unstableDirectory, prefix + "unstable.webp")), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
