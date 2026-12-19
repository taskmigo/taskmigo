import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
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
    assert.match(summary, /### Review in this order/);
    assert.match(
      summary,
      /1\. \[Workspace shell and account\]\(.*reviews\/sections\/workspace-shell-and-account\.md\) — 🔴 1 Missing · 🟠 1 Changed/,
    );
    assert.match(
      summary,
      /2\. \[Ticket types and templates\]\(.*reviews\/sections\/ticket-types-and-templates\.md\) — 🔵 1 New/,
    );
    assert.doesNotMatch(summary, /Screen \/ state/);
    const overview = readFileSync(join(output, "README.md"), "utf8");
    assert.match(overview, /ticket-type-color-picker\/default\.md#mobile-light/);
    assert.match(overview, /\/work\/ticket-types\/\[ticketTypeId\]/);
    assert.match(overview, /<summary>All screenshots by route and viewport<\/summary>/);
    assert.match(summary, /Changed: 1/);
    assert.match(summary, /Unchanged: 1/);
    assert.doesNotMatch(summary, /!\[|<details>/);
    const section = readFileSync(join(output, "reviews/sections/workspace-shell-and-account.md"), "utf8");
    assert.match(section, /# Workspace shell and account/);
    assert.match(section, /\| Before \| After \|/);
    assert.match(section, /!\[Before\]\(\.\.\/\.\.\/images\/screens\/login\/mobile-light-expected\.webp\)/);
    assert.match(
      section,
      /!\[After\]\(\.\.\/\.\.\/images\/diagnostics\/screens\/login\/mobile-light-highlighted\.png\)/,
    );
    assert.match(section, /<summary>All variants \(2\)<\/summary>/);
    // Only README.md, reviews/ and images/ are published, so every relative link must stay inside them.
    for (const path of ["README.md", "reviews/sections/workspace-shell-and-account.md"]) {
      const content = readFileSync(join(output, path), "utf8");
      for (const [, target] of content.matchAll(/\]\((?!https?:)([^)#]+)/g)) {
        assert(existsSync(resolve(output, dirname(path), target)), path + " links to a missing file: " + target);
      }
    }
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
    assert.match(
      summary,
      /Ticket types and templates\]\(.*reviews\/sections\/ticket-types-and-templates\.md\) — 🔴 1 Not captured/,
    );
    const overview = readFileSync(join(output, "README.md"), "utf8");
    assert.match(overview, /Color picker open/);
    assert.match(overview, /default\.md#desktop-light/);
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
  for (const screen of ["ticket-query-completion", "ticket-query-analysis", "ticket-query-invalid"]) {
    assert.equal(planned.filter((key) => key.startsWith("screens/" + screen + "/")).length, 10);
  }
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

test("capture failure diagnostics group projects and distinguish partial candidates from missing screenshots", () => {
  fixture(({ evidence, output, canonical, write }) => {
    const captured = "screens/ticket-detail/desktop-light";
    const missing = "screens/ticket-type-appearance/mobile-dark";
    write(join(canonical, captured + ".webp"), webp);
    write(join(evidence, "candidates", captured + ".webp"), webp);
    const tests = ["desktop-light", "mobile-light"].map((projectName) => ({
      projectName,
      status: "unexpected",
      results: [
        {
          status: "failed",
          errors: [
            {
              message:
                "\u001b[31mError: expect(locator).toHaveText(expected) failed\u001b[0m\nReceived: SECRET <script>",
              location: { file: "/runner/e2e/visual/screens.spec.ts", line: 366 },
            },
          ],
        },
      ],
    }));
    write(
      join(evidence, "capture-report.json"),
      JSON.stringify({
        stats: { expected: 40, unexpected: 2, skipped: 0, flaky: 0 },
        errors: [],
        suites: [{ specs: [{ title: "Ticket detail", file: "screens.spec.ts", tests }] }],
      }),
    );
    const metadata = prepare(evidence, output, {
      canonical,
      planned: [captured, missing],
      capture: "failure",
      comparison: "skipped",
    });
    assert.equal(metadata.captureDiagnostics.failures.length, 1);
    assert.deepEqual(metadata.captureDiagnostics.failures[0].projects, ["desktop-light", "mobile-light"]);
    const summary = renderSummary(metadata, { ...environment, comparison: "skipped" });
    assert.match(summary, /Capture failed/);
    assert.match(summary, /40 passed · 2 failed/);
    assert.match(summary, /Assertion failed: toHaveText \(screens\.spec\.ts:366\)/);
    assert.match(summary, /Comparison did not run/);
    assert.doesNotMatch(summary, /SECRET|<script>|\u001b/);
    const page = readFileSync(join(output, "reviews/screens/ticket-type-appearance/default.md"), "utf8");
    assert.match(page, /capture failed and did not produce this candidate/);
    const capturedPage = readFileSync(join(output, "reviews/screens/ticket-detail/default.md"), "utf8");
    assert.match(capturedPage, /Candidate captured; comparison did not establish its result/);
    assert.match(capturedPage, /desktop-light-candidate\.webp/);
  });
});

test("missing and unreadable capture reports explain the diagnostic gap without inventing a reason", () => {
  fixture(({ evidence, output, canonical, write }) => {
    const options = { canonical, planned: ["screens/home/mobile-light"], capture: "failure", comparison: "skipped" };
    const absent = prepare(evidence, output, options);
    assert.match(renderSummary(absent, { ...environment, comparison: "skipped" }), /Capture diagnostics are missing/);
    write(join(evidence, "capture-report.json"), "{");
    const invalid = prepare(evidence, output, options);
    assert.match(
      renderSummary(invalid, { ...environment, comparison: "skipped" }),
      /Capture diagnostics are unreadable/,
    );
    const skipped = prepare(evidence, output, { ...options, capture: "skipped" });
    assert.match(renderSummary(skipped, { ...environment, comparison: "skipped" }), /Capture did not run/);
  });
});

test("completed capture distinguishes missing planned candidates from unchanged compact omissions", () => {
  fixture(({ evidence, output, canonical, write }) => {
    const unchanged = "screens/home/desktop-light";
    const missing = "screens/home/mobile-light";
    write(join(canonical, unchanged + ".webp"), webp);
    write(join(evidence, "candidates", unchanged + ".webp"), webp);
    const metadata = prepare(evidence, output, {
      canonical,
      planned: [unchanged, missing],
      capture: "success",
      comparison: "success",
    });
    assert.equal(metadata.inventory.find((row) => row.key === missing).status, "Missing");
    const page = readFileSync(join(output, "reviews/screens/home/default.md"), "utf8");
    assert.match(page, /compact page intentionally omits unchanged images/);
    assert.match(page, /capture completed, but the expected candidate file is missing/);
  });
});

test("publishes measured Markdown styling changes and rejects untrusted values", () => {
  fixture(({ evidence, output, canonical, write }) => {
    const key = "components/markdown-content/mobile-light";
    const path = join(evidence, "capture-results", "ticket", "markdown-styles-mobile-light.json");
    write(join(evidence, "candidates", key + ".webp"), webp);
    write(path, JSON.stringify([{ element: "h1", property: "font-size", editor: "28px", streamdown: "24px" }]));
    const options = { canonical, planned: [key], capture: "success", comparison: "failure" };
    prepare(evidence, output, options);
    const review = join(output, "reviews/components/markdown-content/default.md");
    assert.match(readFileSync(review, "utf8"), /\| h1 \| font-size \| 28px \| 24px \|/);
    write(path, JSON.stringify([{ element: "h1", property: "font-size", editor: "<script>", streamdown: "24px" }]));
    prepare(evidence, output, options);
    const invalid = readFileSync(review, "utf8");
    assert.match(invalid, /Style measurements unavailable/);
    assert.doesNotMatch(invalid, /<script>/);
  });
});
