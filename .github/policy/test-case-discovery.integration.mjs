// Checks each discovery against real runner output for fixture suites. It needs the client, E2E and server toolchains,
// so the traceability job runs it: node --test .github/policy/test-case-discovery.integration.mjs
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  discoverPlaywright,
  fixtureModule,
  junitTests,
  reportDirectories,
  reportFiles,
} from "./test-case-discovery.mjs";
import { canonicalSpecification, fingerprint } from "./test-cases.mjs";
import { sources, validateTraceability } from "./test-case-traceability.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));

const discoveries = {
  Vitest() {
    const directory = mkdtempSync(join(tmpdir(), "discovery-check-"));
    try {
      const output = join(directory, "vitest.json");
      execFileSync("node", ["test/discover-test-cases.mjs", output, "test/traceability-fixture"], {
        cwd: join(root, "client"),
        stdio: "inherit",
      });
      const { problems, tests } = JSON.parse(readFileSync(output, "utf8"));
      assert.deepEqual(problems, []);
      return tests;
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  },
  Playwright() {
    const config = "reporting/traceability-fixture/playwright.config.ts";
    const found = discoverPlaywright(root, "playwright-e2e", "e2e", { config });
    assert.equal(found.problem, undefined);
    return found.tests;
  },
  JUnit() {
    const server = join(root, "server");
    // Reports of an earlier run would be read again and could hide a lost reference.
    for (const directory of reportDirectories(join(server, fixtureModule)))
      rmSync(directory, { recursive: true, force: true });
    execFileSync("./gradlew", ["--console=plain", ":testing:traceability-fixture:testCaseDiscovery"], {
      cwd: server,
      stdio: "inherit",
    });
    return reportDirectories(join(server, fixtureModule))
      .flatMap(reportFiles)
      .flatMap((file) => junitTests(readFileSync(file, "utf8")));
  },
};

const specification = { layer: "unit", title: "The fixture keeps its behaviour." };
const changed = { ...specification, title: "The fixture keeps its changed behaviour." };

/** Judges only the reference that the fixtures declare for EXAMPLE-TC-0901, against one version of its specification. */
function judge(tests, version) {
  const declaring = tests.find(({ references }) => references.some((value) => value.startsWith("EXAMPLE-TC-0901:")));
  const item = {
    id: "EXAMPLE-TC-0901",
    automated: true,
    layer: declaring.layer,
    fingerprint: fingerprint(canonicalSpecification(version)),
    file: "fixture",
    line: 1,
  };
  const evidence = Object.keys(sources).map((source) => ({ source, complete: true, tests: [] }));
  evidence[0].tests = [{ ...declaring, references: declaring.references.filter((value) => value.includes("901")) }];
  return validateTraceability({ cases: [item], evidence }).diagnostics.map(({ code }) => code);
}

for (const [runner, discover] of Object.entries(discoveries)) {
  test(`${runner} discovery lists exactly the declared references, which become outdated with the case`, () => {
    const tests = discover();
    assert.deepEqual([...new Set(tests.flatMap(({ references }) => references))].sort(), [
      "EXAMPLE-TC-0901:kdy40CB8",
      "EXAMPLE-TC-0902:bbbbbbbb",
      "EXAMPLE-TC-0903:cccccccc",
      "EXAMPLE-TC-0904:dddddddd",
      // Only the Vitest and Playwright fixtures have a test that would fail if it ran.
      ...(runner === "JUnit" ? [] : ["EXAMPLE-TC-0905:eeeeeeee"]),
    ]);

    assert.deepEqual(judge(tests, specification), []);
    assert.deepEqual(judge(tests, changed), ["TC_OUTDATED"]);
    // The next discovery still reports the declared value: nothing has refreshed it.
    assert.deepEqual(judge(discover(), changed), ["TC_OUTDATED"]);
  });
}

test("JUnit discovery fails on a tag that JUnit rejects, instead of leaving the reference out", () => {
  const arguments_ = [
    "--console=plain",
    "-PtraceabilityRejectedTag",
    ":testing:traceability-fixture:testCaseDiscovery",
  ];
  const result = spawnSync("./gradlew", arguments_, { cwd: join(root, "server"), encoding: "utf8" });

  assert.notEqual(result.status, 0);
  assert.match(result.stdout + result.stderr, /Invalid tag syntax in @Tag\("testcase: EXAMPLE-TC-0906:ffffffff"\)/);
});
