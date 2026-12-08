import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";

import { plannedScreens, prepare, renderSummary } from "./review-report.mjs";

const environment = {
  repository: "taskmigo/taskmigo",
  sourceSha: "a".repeat(40),
  runId: "123",
  attempt: "1",
  artifactId: "456",
  comparison: "failure",
  commit: "b".repeat(40),
};
const webp = Buffer.from("UklGRhwAAABXRUJQVlA4TA8AAAAvAAAAAAcQ/Y/+ByKi/wEA", "base64");
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC",
  "base64",
);

function fixture(run) {
  const root = mkdtempSync(join(tmpdir(), "visual-review-"));
  try {
    const evidence = join(root, "evidence");
    const output = join(root, "output");
    const canonical = join(root, "canonical");
    const write = (path, bytes) => {
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, bytes);
    };
    run({ evidence, output, canonical, write });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test("publishes compact inventory and separate exact candidate, comparison and diagnostic images", () => {
  fixture(({ evidence, output, canonical, write }) => {
    const changed = "screens/login/mobile-light";
    const unchanged = "screens/login/mobile-dark";
    const added = "screens/ticket-type-color-picker/mobile-light";
    const missing = "screens/login/desktop-light";
    for (const key of [changed, unchanged, missing]) write(join(canonical, key + ".webp"), webp);
    for (const key of [changed, unchanged, added]) write(join(evidence, "candidates", key + ".webp"), webp);
    for (const kind of ["expected", "actual", "diff"]) {
      write(join(evidence, "test-results", "login", changed + "-" + kind + ".webp"), kind === "diff" ? png : webp);
    }
    write(join(evidence, "diagnostics", changed + "-highlighted.png"), png);
    write(join(evidence, "diagnostics", changed + "-zoom-after.png"), png);
    const message = "1 pixel (ratio 0.01 of all image pixels) is different.\n\n  Snapshot: " + changed + ".webp";
    write(
      join(evidence, "report.json"),
      JSON.stringify({
        stats: { expected: 1, unexpected: 1, skipped: 0 },
        suites: [{ specs: [{ tests: [{ results: [{ errors: [{ message }] }] }] }] }],
      }),
    );
    const metadata = prepare(evidence, output, { canonical, planned: [], capture: "success", comparison: "failure" });
    assert.equal(metadata.captured, 3);
    const rows = new Map(metadata.inventory.map((row) => [row.key, row]));
    assert.equal(rows.get(changed).status, "Changed");
    assert.equal(rows.get(changed).changedPixels, 1);
    assert.equal(rows.get(unchanged).status, "Unchanged");
    assert.equal(rows.get(added).status, "New");
    assert.equal(rows.get(missing).status, "Missing");
    assert.deepEqual(readFileSync(join(output, rows.get(changed).candidate)), webp);
    assert.deepEqual(readFileSync(join(output, rows.get(changed).images.diff)), png);
    assert.deepEqual(readFileSync(join(output, rows.get(changed).highlighted)), png);
    assert.equal(rows.get(unchanged).candidate, undefined);
    const summary = renderSummary(metadata, environment);
    assert.match(summary, /ticket-type-color-picker\/default\.md#mobile-light/);
    assert.match(summary, /\/work\/ticket-types\/\[ticketTypeId\]/);
    assert.match(summary, /Changed: 1/);
    assert.match(summary, /Unchanged: 1/);
    assert.doesNotMatch(summary, /!\[|<details>/);
    const page = readFileSync(join(output, "reviews/screens/login/default.md"), "utf8");
    assert.match(page, /## mobile-light/);
    assert.match(page, /Changed pixels: 1/);
    assert.match(page, /mobile-light-highlighted\.png/);
    assert.match(page, /mobile-light-candidate\.webp/);
    assert.match(page, /<summary>Before \/ Diff<\/summary>/);
    assert.doesNotMatch(page, /zoom-/);
    write(join(evidence, "test-results", "login", changed + "-actual.webp"), png);
    assert.throws(
      () => prepare(evidence, output, { canonical, planned: [], comparison: "failure" }),
      /Invalid comparison image format: actual/,
    );
  });
});

test("partial capture shows missing planned screens and never labels unverified candidates green", () => {
  fixture(({ evidence, output, canonical, write }) => {
    const captured = "screens/home/desktop-light";
    const missing = "screens/ticket-type-color-picker/desktop-light";
    write(join(canonical, captured + ".webp"), webp);
    write(join(evidence, "candidates", captured + ".webp"), webp);
    const metadata = prepare(evidence, output, {
      canonical,
      planned: [captured, missing],
      capture: "failure",
      comparison: "skipped",
    });
    const rows = new Map(metadata.inventory.map((row) => [row.key, row]));
    assert.equal(rows.get(captured).status, "Unverified");
    assert.equal(rows.get(missing).status, "Not captured");
    assert.equal(rows.get(missing).candidate, undefined);
    const summary = renderSummary(metadata, { ...environment, comparison: "skipped" });
    assert.match(summary, /Not captured: 1/);
    assert.match(summary, /Unverified: 1/);
    assert.match(summary, /Color picker open/);
    assert.match(summary, /default\.md#desktop-light/);
  });
});

test("behavior failures do not establish unchanged screenshots", () => {
  fixture(({ evidence, output, canonical, write }) => {
    const key = "screens/home/mobile-light";
    write(join(canonical, key + ".webp"), webp);
    write(join(evidence, "candidates", key + ".webp"), webp);
    write(
      join(evidence, "report.json"),
      JSON.stringify({
        stats: { expected: 0, unexpected: 1, skipped: 0 },
        suites: [{ specs: [{ tests: [{ results: [{ errors: [{ message: "button not visible" }] }] }] }] }],
      }),
    );
    const metadata = prepare(evidence, output, { canonical, planned: [], capture: "success", comparison: "failure" });
    assert.equal(metadata.inventory[0].status, "Unverified");
  });
});

test("planned inventory contains all ten open color picker variants and no duplicate keys", () => {
  const planned = plannedScreens();
  assert.equal(new Set(planned).size, planned.length);
  assert.equal(planned.filter((key) => key.startsWith("screens/ticket-type-color-picker/")).length, 10);
  assert.equal(planned.filter((key) => key.startsWith("screens/account/")).length, 5);
});

test("no-capture runs still publish navigation without invented images", () => {
  fixture(({ evidence, output, canonical }) => {
    const metadata = prepare(evidence, output, {
      canonical,
      planned: ["screens/ticket-type-color-picker/mobile-dark"],
      capture: "skipped",
      comparison: "skipped",
    });
    const summary = renderSummary(metadata, { ...environment, comparison: "skipped" });
    assert.match(summary, /Captured screenshots:\*\* 0 \/ 1/);
    assert.match(summary, /Not captured: 1/);
    assert.doesNotMatch(summary, /!\[/);
    const page = readFileSync(join(output, "reviews/screens/ticket-type-color-picker/default.md"), "utf8");
    assert.match(page, /No screenshot available/);
    assert.doesNotMatch(page, /!\[/);
  });
});
