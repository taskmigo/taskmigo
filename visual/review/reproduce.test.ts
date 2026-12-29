import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import type { JSONReport, JSONReportSpec } from "@playwright/test/reporter";

import { type Report, reproduceChanged, reproducedSelection, type Selection, selectReproduction } from "./reproduce.ts";

/** A reduced spec of a Playwright report, with only what the selection reads. */
function entry(title: string, project: string, snapshots: string[] = [], failed = false) {
  return {
    file: "workspace.visual.spec.ts",
    title,
    tests: [
      {
        projectName: project,
        status: failed ? "unexpected" : "expected",
        results: [
          {
            status: failed ? "failed" : "passed",
            annotations: snapshots.map((description) => ({ type: "visual-snapshot", description })),
          },
        ],
      },
    ],
  };
}

type Entry = ReturnType<typeof entry>;

function report(specs: Entry[]): Report {
  const unexpected = specs.filter((spec) => spec.tests[0]?.status === "unexpected").length;
  return {
    suites: [{ title: "", file: "", line: 0, column: 0, specs: specs as unknown as JSONReportSpec[] }],
    errors: [],
    stats: { expected: specs.length - unexpected, unexpected, flaky: 0, skipped: 0 },
  };
}

const home = entry("Home", "desktop-light", ["screens/home/desktop-light.webp", "screens/home/desktop-dark.webp"]);
const mobile = entry("Home", "mobile-light", ["screens/home/mobile-light.webp"]);
const account = entry("Account", "desktop-light", ["screens/account/desktop-light.webp"]);

function mismatch(snapshot: string) {
  return entry(snapshot, "", [], true);
}

test("selects each exact owner once, including both themes, without unrelated projects", () => {
  const selected = selectReproduction(
    report([home, mobile, account]),
    report([
      mismatch("screens/home/desktop-light.webp"),
      mismatch("screens/home/desktop-dark.webp"),
      entry("screens/home/mobile-light.webp", ""),
    ]),
  );
  assert(selected);
  assert.deepEqual(selected.lines, ["[desktop-light] › workspace.visual.spec.ts › Home"]);
  assert.equal(reproducedSelection(report([home]), selected), true);
  assert.equal(reproducedSelection(report([mobile]), selected), false);
  assert.equal(reproducedSelection(report([home, account]), selected), false);
});

test("retains all distinct owning scenarios and projects", () => {
  const selected = selectReproduction(
    report([home, mobile, account]),
    report([mismatch("screens/home/mobile-light.webp"), mismatch("screens/account/desktop-light.webp")]),
  );
  assert(selected);
  assert.deepEqual(selected.lines, [
    "[desktop-light] › workspace.visual.spec.ts › Account",
    "[mobile-light] › workspace.visual.spec.ts › Home",
  ]);
  assert.equal(reproducedSelection(report([mobile, account]), selected), true);
});

test("falls back for unknown ownership, non-snapshot failure, duplicate ownership or incomplete reports", () => {
  const failed = report([mismatch("screens/home/desktop-light.webp")]);
  assert.equal(selectReproduction(report([mobile]), failed), null);
  assert.equal(selectReproduction(report([home]), report([mismatch("candidate inventory is not empty")])), null);
  const duplicate = entry("Other", "desktop-light", ["screens/home/desktop-light.webp"]);
  assert.equal(selectReproduction(report([home, duplicate]), failed), null);
  assert.equal(selectReproduction({ ...report([home]), errors: [{ message: "truncated" }] }, failed), null);
  assert.equal(selectReproduction(report([home]), { ...failed, stats: { ...failed.stats, unexpected: 2 } }), null);
  assert.equal(selectReproduction(report([home]), report([entry("screens/home/desktop-light.webp", "")])), null);
  assert.equal(selectReproduction(report([entry("Home", "desktop-light", [], true)]), failed), null);
});

test("native JSON report annotations select the exact project and nested test", () => {
  const root = mkdtempSync(join(tmpdir(), "visual-reproduction-selection-"));
  try {
    const config = join(root, "playwright.config.mjs");
    const testFile = join(root, "screens.spec.mjs");
    const list = join(root, "selection.txt");
    const cli = fileURLToPath(new URL("../node_modules/@playwright/test/cli.js", import.meta.url));
    writeFileSync(
      config,
      'export default { testDir: ".", workers: 1, retries: 0, projects: [{ name: "desktop-light" }, { name: "mobile-light" }] };',
    );
    writeFileSync(
      testFile,
      `import { test } from ${JSON.stringify(import.meta.resolve("@playwright/test"))};
test.describe("Workspace", () => {
  test("Home", ({}, info) => {
    info.annotations.push({ type: "visual-snapshot", description: "screens/home/" + info.project.name + ".webp" });
  });
  test("Account", () => {});
});`,
    );
    function nativeReport(name: string, args: string[] = []): JSONReport {
      const reportPath = join(root, name + ".json");
      const result = spawnSync(process.execPath, [cli, "test", "--config", config, "--reporter=json", ...args], {
        cwd: root,
        env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_FILE: reportPath },
        encoding: "utf8",
        timeout: 60_000,
      });
      assert.equal(result.status, 0, result.error?.message ?? result.stderr ?? result.stdout);
      return JSON.parse(readFileSync(reportPath, "utf8"));
    }
    const capture = nativeReport("capture");
    assert.equal(capture.stats.expected, 4);
    const selection = selectReproduction(capture, report([mismatch("screens/home/mobile-light.webp")]));
    assert.ok(selection);
    assert.deepEqual(selection.lines, ["[mobile-light] › screens.spec.mjs › Workspace › Home"]);
    writeFileSync(list, selection.lines.join("\n") + "\n");
    const reproduced = nativeReport("reproduced", ["--test-list", list]);
    assert.equal(reproduced.stats.expected, 1);
    assert.equal(reproducedSelection(reproduced, selection), true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("reproduction preserves native failure status and falls back when selection is unconfirmed", () => {
  const capture = report([home, mobile]);
  const comparison = report([mismatch("screens/home/desktop-light.webp")]);
  const failed = {
    ...home,
    tests: [{ projectName: "desktop-light", status: "unexpected", results: [{ status: "failed", annotations: [] }] }],
  };
  const failure = { status: 1, report: report([failed]) };
  assert.equal(
    reproduceChanged(capture, comparison, (selection) => {
      assert.ok(selection);
      return failure;
    }),
    failure,
  );

  const calls: (Selection | null)[] = [];
  const complete = { status: 0, report: capture };
  const result = reproduceChanged(capture, comparison, (selection) => {
    calls.push(selection);
    return selection ? { status: 1, report: report([mobile]) } : complete;
  });
  assert.equal(result, complete);
  assert.equal(calls.length, 2);
  assert.ok(calls[0]);
  assert.equal(calls[1], null);
});
