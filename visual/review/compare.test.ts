import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import type { JSONReport, JSONReportSpec } from "@playwright/test/reporter";
import sharp from "sharp";

import { prepare } from "./report.ts";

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
    const cases: [name: string, baseline: Buffer | undefined, candidate: Buffer | undefined][] = [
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
    const comparison = runComparison(root, "comparison", baselines, candidates);
    assert.equal(comparison.status, 1);
    assert.equal(comparison.specs.length, cases.length + 1);
    for (const [name, baseline] of cases) {
      const outcome = assertOutcome(comparison, `screens/${name}`, name === "match.webp" ? "passed" : "failed");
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

interface Comparison {
  output: string;
  status: number | null;
  specs: JSONReportSpec[];
}

function runComparison(root: string, name: string, baselines: string, candidates: string): Comparison {
  const output = join(root, name);
  mkdirSync(output, { recursive: true });
  const reportPath = join(output, "report.json");
  const result = spawnSync(
    process.execPath,
    [
      fileURLToPath(new URL("../node_modules/@playwright/test/cli.js", import.meta.url)),
      "test",
      "--config",
      fileURLToPath(new URL("./playwright.config.ts", import.meta.url)),
      "--update-snapshots=none",
      "--reporter=json",
    ],
    {
      env: {
        ...process.env,
        VISUAL_COMPARISON_BASELINES: baselines,
        VISUAL_COMPARISON_CANDIDATES: candidates,
        VISUAL_COMPARISON_OUTPUT: join(output, "test-results"),
        PLAYWRIGHT_JSON_OUTPUT_FILE: reportPath,
      },
      encoding: "utf8",
      timeout: 60_000,
    },
  );
  assert.equal(result.error, undefined);
  const report: JSONReport = JSON.parse(readFileSync(reportPath, "utf8"));
  assert.equal(report.errors.length, 0, JSON.stringify(report.errors));
  return { output, status: result.status, specs: report.suites.flatMap((suite) => suite.specs) };
}

function assertOutcome(run: Comparison, name: string, status: "passed" | "failed") {
  const outcome = run.specs.find((entry) => entry.title === name)?.tests[0]?.results[0];
  assert(outcome, `Missing report for ${name}`);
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

test("the review report reads the results of a real comparison", async () => {
  const root = mkdtempSync(join(tmpdir(), "taskmigo-visual-report-"));
  try {
    const baselines = join(root, "baselines");
    const candidates = join(root, "candidates");
    const original = await image();
    const cases: Record<string, [baseline: Buffer | undefined, candidate: Buffer]> = {
      Unchanged: [original, original],
      Changed: [original, await image(8, 8, true)],
      New: [undefined, original],
    };
    for (const directory of [baselines, candidates]) mkdirSync(join(directory, "screens/login"), { recursive: true });
    for (const [status, [baseline, candidate]] of Object.entries(cases)) {
      const name = `screens/login/${status.toLowerCase()}.webp`;
      if (baseline) writeFileSync(join(baselines, name), baseline);
      writeFileSync(join(candidates, name), candidate);
    }
    const { output } = runComparison(root, "comparison", baselines, candidates);
    cpSync(candidates, join(output, "candidates"), { recursive: true });
    const { inventory } = prepare(output, join(output, "review"), {
      canonical: baselines,
      planned: [],
      capture: "success",
      comparison: "failure",
    });
    assert.deepEqual(
      Object.fromEntries(inventory.map((row) => [row.key, row.status])),
      Object.fromEntries(Object.keys(cases).map((status) => ["screens/login/" + status.toLowerCase(), status])),
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
