/**
 * Every test declares the features that it proves, so that a change can run the tests of its feature first, and the
 * smoke set runs before anything else. testing/features.json names the features, each catalogue case declares its
 * features and whether it is in the smoke set, and the runners' native discovery reports what each test declares.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { parseReference } from "./test-case-traceability.mjs";

export const readFeatures = (root) =>
  Object.keys(JSON.parse(readFileSync(join(root, "testing/features.json"), "utf8")));

const hints = {
  TC_FEATURE_TAG_MISSING: "Declare the features of this case first on its tags, for example `@feature/tickets`.",
  TC_FEATURE_TAG_UNKNOWN: "Use a feature of testing/features.json.",
  TC_SMOKE_LAYER: "Only an end-to-end case can be in the smoke set.",
  TEST_FEATURE_MISSING: "Declare the feature of this test, see docs/engineering/standards/test-layers.md.",
  TEST_FEATURE_UNKNOWN: "Use a feature of testing/features.json.",
  TEST_FEATURE_MISMATCH: "Add every feature that the referenced case declares.",
  TEST_BROWSER_PROFILE_MISSING: "Tag this test browser:fine or browser:touch, or no browser profile runs it.",
  TEST_BROWSER_PROFILE_MISMATCH:
    "Make the browser tags of the test and of the case agree, or ask Quality Control to change the case.",
  TEST_SMOKE_CASE_MISSING:
    "A @smoke scenario proves a @smoke case. Ask Quality Control to mark the case, or remove the tag.",
  TEST_SMOKE_TAG_MISSING: "Tag a scenario that proves this @smoke case with @smoke.",
};

const diagnostic = (code, values) => ({ code, ...values, hint: hints[code] });

export function validateCatalogueFeatures(cases, features) {
  const known = new Set(features);
  return cases.flatMap(({ id, file, line, layer, smoke, features: declared }) => {
    const at = { file, line, id };
    const found = declared
      .filter((feature) => !known.has(feature))
      .map((feature) => diagnostic("TC_FEATURE_TAG_UNKNOWN", { ...at, actual: feature }));
    if (!declared.length) found.push(diagnostic("TC_FEATURE_TAG_MISSING", at));
    if (smoke && layer !== "e2e") found.push(diagnostic("TC_SMOKE_LAYER", { ...at, actual: layer }));
    return found;
  });
}

/**
 * `evidence` holds, for each discovery source, every listed test with its `features` and `references`. A test that a
 * browser runs also has `browser: true` and its `profiles`.
 */
export function validateTestFeatures({ cases, features, evidence }) {
  const known = new Set(features);
  const caseById = new Map(cases.map((item) => [item.id, item]));
  const diagnostics = new Map();
  const add = (code, values) => {
    const item = diagnostic(code, values);
    diagnostics.set(JSON.stringify(item), item);
  };

  const smokeProved = new Set();
  // The profiles on which the tests of each browser case run.
  const provedOn = new Map();
  for (const { source, tagged = [] } of evidence) {
    for (const test of tagged) {
      const at = { file: test.file ?? source, ...(test.line ? { line: test.line } : {}), test: test.name };
      if (!test.features.length) add("TEST_FEATURE_MISSING", at);
      for (const feature of test.features) {
        if (!known.has(feature)) add("TEST_FEATURE_UNKNOWN", { ...at, actual: feature });
      }
      const runsOn = test.profiles ?? [];
      if (test.browser && !runsOn.length) add("TEST_BROWSER_PROFILE_MISSING", at);
      const proved = test.references.map((reference) => caseById.get(parseReference(reference).id)).filter(Boolean);
      for (const item of proved) {
        if (test.browser && item.layer === "browser") {
          provedOn.set(item.id, new Set([...(provedOn.get(item.id) ?? []), ...runsOn]));
          if (!runsOn.every((profile) => item.profiles.includes(profile))) {
            add("TEST_BROWSER_PROFILE_MISMATCH", { ...at, id: item.id, expected: item.profiles, actual: runsOn });
          }
        }
        if (!item.features.every((feature) => test.features.includes(feature))) {
          add("TEST_FEATURE_MISMATCH", { ...at, id: item.id, expected: item.features, actual: test.features });
        }
        if (test.smoke && item.smoke) smokeProved.add(item.id);
      }
      if (test.smoke && !proved.some((item) => item.smoke)) add("TEST_SMOKE_CASE_MISSING", at);
    }
  }

  // The tests of a case together run on every profile that the case names.
  for (const item of cases) {
    const found = provedOn.get(item.id);
    if (!found || item.profiles.every((profile) => found.has(profile))) continue;
    const at = { file: item.file, line: item.line, id: item.id };
    add("TEST_BROWSER_PROFILE_MISMATCH", { ...at, expected: item.profiles, actual: [...found] });
  }

  // Only the end-to-end listing can show that a smoke case has no smoke scenario.
  if (evidence.some(({ source, complete }) => source === "playwright-e2e" && complete)) {
    for (const item of cases) {
      if (!item.smoke || !item.automated || smokeProved.has(item.id)) continue;
      add("TEST_SMOKE_TAG_MISSING", { file: item.file, line: item.line, id: item.id });
    }
  }

  return [...diagnostics.values()];
}
