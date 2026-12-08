import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";

import { prepare, renderSummary } from "./review-report.mjs";

const environment = {
  repository: "taskmigo/taskmigo",
  sourceSha: "a".repeat(40),
  runId: "123",
  attempt: "1",
  artifactId: "456",
  comparison: "failure",
  commit: "b".repeat(40),
};

test("publishes only failed screenshot attachments without changing their bytes", () => {
  const root = mkdtempSync(join(tmpdir(), "visual-review-"));
  try {
    const evidence = join(root, "evidence");
    const output = join(root, "output");
    const bytes = Buffer.from("UklGRhwAAABXRUJQVlA4TA8AAAAvAAAAAAcQ/Y/+ByKi/wEA", "base64");
    const diff = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC",
      "base64",
    );
    const write = (path, data) => {
      const target = join(evidence, path);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, data);
    };
    write("candidates/screens/login/mobile-light.webp", bytes);
    write("candidates/screens/login/mobile-dark.webp", bytes);
    for (const kind of ["expected", "actual", "diff"]) {
      write(
        "test-results/screens-Login-mobile-light/screens/login/mobile-light-" + kind + ".webp",
        kind === "diff" ? diff : bytes,
      );
    }
    write("test-results/screens-Login-mobile-light/error-context.md", "not an image");
    for (const kind of ["highlighted", "zoom-before", "zoom-after", "zoom-diff"]) {
      write("diagnostics/screens/login/mobile-light-" + kind + ".png", diff);
    }
    const message = "1 pixel (ratio 0.01 of all image pixels) is different. screens/login/mobile-light-actual.webp";
    const errors = [{ message }];
    const results = [{ errors }];
    const suites = [{ specs: [{ tests: [{ results }] }] }];
    write("report.json", JSON.stringify({ stats: { expected: 1, unexpected: 1, skipped: 0 }, suites }));
    const metadata = prepare(evidence, output);
    assert.equal(metadata.captured, 2);
    assert.equal(metadata.comparisons.length, 1);
    assert.equal(metadata.comparisons[0].changedPixels, 1);
    assert.deepEqual(readFileSync(join(output, metadata.comparisons[0].highlighted)), diff);
    assert.deepEqual(readFileSync(join(output, metadata.comparisons[0].images.actual)), bytes);
    assert.deepEqual(readFileSync(join(output, metadata.comparisons[0].images.diff)), diff);
    const summary = renderSummary(metadata, environment);
    assert.match(summary, /Failed screenshot comparisons:\*\* 1/);
    assert.ok(summary.includes("<summary><code>/login</code></summary>"));
    assert.ok(summary.includes("<summary>mobile-light</summary>"));
    assert.doesNotMatch(summary, /zoom-|Zoomed regions/);
    assert.ok(summary.includes("**Changed pixels:** 1 (Playwright)"));
    assert.match(summary, /mobile-light-diff\.png/);
    assert.match(summary, new RegExp(environment.commit));
    assert.doesNotMatch(summary, /mobile-dark\.webp|error-context/);
    // A PNG candidate is not an approved lossless WebP screenshot.
    write("test-results/screens-Login-mobile-light/screens/login/mobile-light-actual.webp", diff);
    assert.throws(() => prepare(evidence, output), /Invalid comparison image format: actual/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("reports a comparison without attachments without inventing screenshots", () => {
  const summary = renderSummary({ captured: 0, comparisons: [], stats: null }, { ...environment, commit: "" });
  assert.match(summary, /No failed screenshot attachments/);
  assert.doesNotMatch(summary, /raw\.githubusercontent\.com/);
});

test("uses browser URL paths as screenshot headings and preserves variants", () => {
  const cases = [
    ["screens/home/desktop-light", "/"],
    ["screens/account/desktop-light", "/account"],
    ["screens/login/mobile-dark", "/login"],
    ["screens/login/mobile-light-error", "/login?error"],
    ["screens/workspace/mobile-light-navigation", "/overview"],
    ["screens/workspace/desktop-light-account-menu", "/overview"],
    ["screens/work-items/desktop-light-empty", "/work/tickets"],
    ["screens/create-work-item/desktop-light", "/work/tickets/new"],
    ["screens/work-items/tablet-landscape-light-error", "/work/tickets"],
    ["screens/settings/desktop-dark", "/settings"],
  ];
  const comparisons = cases.map(([key]) => ({ key, images: {} }));
  comparisons.push({ key: "components/button/desktop-light", images: {} });
  const summary = renderSummary({ captured: comparisons.length, comparisons, stats: null }, environment);
  for (const [key, url] of cases) {
    const variant = key.split("/").at(-1);
    assert.ok(summary.includes("<summary><code>" + url + "</code></summary>"));
    assert.ok(summary.includes("<summary>" + variant + "</summary>"));
  }
  assert.ok(summary.includes("<summary><code>components/button</code></summary>"));
  assert.equal(summary.split("<summary><code>/overview</code></summary>").length, 2);
  assert.doesNotMatch(summary, /<details open/);
});

test("shows one annotated After preview linked to the original candidate without zooms", () => {
  const key = "screens/work-items/desktop-light";
  const highlighted = "images/diagnostics/" + key + "-highlighted.png";
  const images = {
    expected: "images/" + key + "-expected.webp",
    actual: "images/" + key + "-actual.webp",
    diff: "images/" + key + "-diff.png",
  };
  const summary = renderSummary(
    { captured: 1, comparisons: [{ key, changedPixels: 3, images, highlighted }], stats: null },
    environment,
  );
  assert.ok(summary.includes("**Changed pixels:** 3 (Playwright)"));
  assert.equal(summary.split("[![").length - 1, 3);
  const root = "https://raw.githubusercontent.com/" + environment.repository + "/" + environment.commit + "/";
  assert.ok(summary.includes("[![actual](" + root + highlighted + ")](" + root + images.actual + ")"));
  assert.doesNotMatch(summary, /zoom-|Zoomed regions/);
});
