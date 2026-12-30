import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { readFeatures, validateCatalogueFeatures, validateTestFeatures } from "./test-case-features.mjs";
import { junitFeatures, playwrightFeatures } from "./test-case-discovery.mjs";
import { parseCases } from "./test-cases.mjs";

const features = ["tickets", "access"];
const codes = (diagnostics) => diagnostics.map(({ code }) => code);
const parse = (tags) =>
  parseCases("testing/cases/example.md", `## Saving\n\n- [x] EXAMPLE-TC-0001: A case.\\\n      ${tags}\n`);
const catalogue = (tags) => parse(tags).cases;
const tags = (first, layer = "unit") => [first, `\`@none\` \`@${layer}\` \`@low\``].filter(Boolean).join(" ").trim();

test("reads every feature and the smoke mark from the tag line of a case", () => {
  const { cases, diagnostics } = parse(tags("`@feature/tickets` `@feature/access` `@smoke`", "e2e"));
  assert.deepEqual(diagnostics, []);
  assert.deepEqual([cases[0].features, cases[0].smoke], [["tickets", "access"], true]);
});

test("asks for the features first, then the smoke mark, then the other tags", () => {
  for (const line of [
    "`@none` `@feature/tickets` `@unit` `@low`",
    "`@smoke` `@feature/tickets` `@none` `@e2e` `@low`",
    "`@feature/tickets` `@none` `@smoke` `@e2e` `@low`",
  ]) {
    assert.deepEqual(codes(parse(line).diagnostics), ["TC_METADATA_ORDER"]);
  }
});

test("asks every case for known features, and keeps the smoke set to end-to-end cases", () => {
  const judge = (line) => codes(validateCatalogueFeatures(catalogue(line), features));

  assert.deepEqual(judge(tags("`@feature/tickets`")), []);
  assert.deepEqual(judge(tags("")), ["TC_FEATURE_TAG_MISSING"]);
  assert.deepEqual(judge(tags("`@feature/ticket`")), ["TC_FEATURE_TAG_UNKNOWN"]);
  assert.deepEqual(judge(tags("`@feature/tickets` `@smoke`", "unit")), ["TC_SMOKE_LAYER"]);
});

const judge = (line, tagged) =>
  codes(
    validateTestFeatures({
      cases: catalogue(line),
      features,
      evidence: [{ source: "playwright-e2e", complete: true, tagged: tagged.map((item) => ({ name: "a", ...item })) }],
    }),
  );
const references = ["EXAMPLE-TC-0001:abcdefgh"];

test("asks every test for known features that include all of each case it proves", () => {
  const line = tags("`@feature/tickets` `@feature/access`");

  assert.deepEqual(judge(line, [{ features: ["tickets", "access"], references }]), []);
  assert.deepEqual(judge(line, [{ features: [], references: [] }]), ["TEST_FEATURE_MISSING"]);
  assert.deepEqual(judge(line, [{ features: ["ticket"], references: [] }]), ["TEST_FEATURE_UNKNOWN"]);
  assert.deepEqual(judge(line, [{ features: ["tickets"], references }]), ["TEST_FEATURE_MISMATCH"]);
});

test("keeps the smoke cases and the smoke scenarios in step", () => {
  const smoke = tags("`@feature/tickets` `@smoke`", "e2e");
  const scenario = { features: ["tickets"], references };

  assert.deepEqual(judge(smoke, [{ ...scenario, smoke: true }]), []);
  assert.deepEqual(judge(smoke, [{ ...scenario, smoke: false }]), ["TEST_SMOKE_TAG_MISSING"]);
  assert.deepEqual(judge(tags("`@feature/tickets`", "e2e"), [{ ...scenario, smoke: true }]), [
    "TEST_SMOKE_CASE_MISSING",
  ]);
});

test("reads the features that Playwright and JUnit list, also for tests without a reference", () => {
  const spec = { title: "saves", file: "a.e2e.spec.ts", line: 3, tags: ["feature/tickets", "smoke"] };
  const report = {
    config: { rootDir: "/repository/e2e/tests" },
    suites: [{ specs: [{ ...spec, tests: [{ annotations: [] }] }] }],
  };
  const [listed] = playwrightFeatures(report, "/repository");
  assert.deepEqual([listed.features, listed.smoke], [["tickets"], true]);

  const xml =
    '<e:events><e:started><methodSource className="ExampleUnitTest" methodName="saves"/>' +
    "<tag>feature/tickets</tag><tag>feature/access</tag></e:started></e:events>";
  assert.deepEqual(junitFeatures(xml), [
    { name: "ExampleUnitTest#saves", features: ["tickets", "access"], references: [] },
  ]);
});

test("keeps each feature name from starting another, so that a filter selects one feature", () => {
  const names = readFeatures(fileURLToPath(new URL("../../", import.meta.url)));

  assert.deepEqual(
    names.filter((name) => names.some((other) => other !== name && other.startsWith(name))),
    [],
  );
});
