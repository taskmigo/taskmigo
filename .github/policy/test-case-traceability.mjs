/**
 * Compares the catalogue (expected ID, fingerprint and layer) with the references that the runners' native discovery
 * reports. It says which specification an implementation declares, never whether the test passes or asserts it.
 */

/** The layers that the tests of each discovery source can have. */
export const sources = {
  vitest: ["unit", "integration", "component", "feature"],
  junit: ["unit", "integration"],
  "playwright-e2e": ["e2e"],
  "playwright-visual": ["visual"],
};

/** The layer that owns a test, by where the test lives. */
export function layerOf(path) {
  if (/^e2e\/tests\/.+\.spec\.ts$/.test(path)) return "e2e";
  if (/^e2e\/visual\/.+\.spec\.ts$/.test(path)) return "visual";
  if (!/^client\/.+\.test\.tsx?$/.test(path)) return undefined;
  // Tests against a real Redis server need more than Node, like the server's integration tests.
  if (/\.redis\.test\.ts$/.test(path)) return "integration";
  if (/\.browser\.test\.tsx$/.test(path)) return path.startsWith("client/packages/ui/") ? "component" : "feature";
  return "unit";
}

/** A key, annotation type or tag prefix that was meant to be `testcase`, which discovery must not pass over. */
export const isAlias = (key) => key !== "testcase" && /^(tc|test[-_ ]?cases?)$/i.test(key);

/** A tag that starts with a case ID was meant to be a reference, but lost its prefix. */
export const isBareReference = (tag) => /^TKT-\d{3}(:|$)/.test(tag);

const hints = {
  TC_CATALOGUE_OUTDATED: "Ask QC to review this test and check the case, or remove the reference.",
  TC_EVIDENCE_INCOMPLETE: "Fix the discovery problem. Missing implementations are not judged until it succeeds.",
  TC_FINGERPRINT_MISSING: "Review the specification, then declare testcase:<ID>:<fingerprint>. See --fingerprint <ID>.",
  TC_IMPLEMENTATION_MISSING: "Declare the reviewed reference on the test that proves this case, or uncheck the case.",
  TC_LAYER_MISMATCH: "Prove the case at its own layer, or ask QC to change the layer.",
  TC_OUTDATED: "Review the current specification and this test before updating the fingerprint.",
  TC_REF_ALIAS: "Use testcase as the only Test Case key, annotation type or tag prefix, spelled like that.",
  TC_REF_MALFORMED: "Declare <ID>:<fingerprint> with the framework's testcase metadata, for example TKT-001:k7P2mX9a.",
  TC_REF_RETIRED: "Move the reference to an active case, or remove it.",
  TC_REF_UNKNOWN: "Use the ID of an active case in testing/cases.",
};

const referencePattern = /^(TKT-\d{3}):([A-Za-z0-9_-]{8})$/;

export function parseReference(value) {
  if (typeof value !== "string") return { problem: "TC_REF_MALFORMED" };
  const reference = referencePattern.exec(value);
  if (reference) return { id: reference[1], fingerprint: reference[2] };
  const bare = /^(TKT-\d{3}):?$/.exec(value);
  return bare ? { id: bare[1], problem: "TC_FINGERPRINT_MISSING" } : { problem: "TC_REF_MALFORMED" };
}

const diagnostic = (code, values) => ({ code, ...values, hint: hints[code] });

/**
 * @param cases catalogue cases with their `fingerprint`
 * @param evidence one `{ source, complete, problem?, tests }` for each discovery that ran
 * @param skipped sources that the caller chose not to discover, so nothing is judged missing on their layers
 */
export function validateTraceability({ cases, retiredCases = new Map(), evidence, skipped = [] }) {
  const caseById = new Map(cases.map((item) => [item.id, item]));
  const implemented = new Set();
  const diagnostics = new Map();
  const add = (code, values) => {
    const item = diagnostic(code, values);
    diagnostics.set(JSON.stringify(item), item);
  };

  const complete = new Set();
  const notAsked = new Set(skipped);
  for (const source of Object.keys(sources)) {
    if (notAsked.has(source)) continue;
    const found = evidence.filter((item) => item.source === source);
    if (found.length && found.every((item) => item.complete)) complete.add(source);
    else {
      const problem = found.find((item) => !item.complete)?.problem ?? "no discovery evidence";
      add("TC_EVIDENCE_INCOMPLETE", { file: source, actual: problem });
    }
  }

  for (const { source, tests } of evidence) {
    for (const test of tests) {
      const at = { file: test.file ?? source, ...(test.line ? { line: test.line } : {}), test: test.name };
      for (const alias of test.aliases ?? []) add("TC_REF_ALIAS", { ...at, actual: alias });
      if (test.invalid !== undefined) add("TC_REF_MALFORMED", { ...at, actual: test.invalid });
      for (const declared of test.references) {
        const { id, fingerprint, problem } = parseReference(declared);
        if (problem) add(problem, { ...at, ...(id ? { id } : {}), actual: declared });
        if (!id) continue;
        const item = caseById.get(id);
        if (retiredCases.has(id)) add("TC_REF_RETIRED", { ...at, id });
        else if (!item) add("TC_REF_UNKNOWN", { ...at, id });
        if (!item || problem) continue;

        implemented.add(id);
        if (test.layer !== item.layer) {
          add("TC_LAYER_MISMATCH", { ...at, id, expected: item.layer, actual: test.layer ?? "unknown" });
        }
        if (fingerprint !== item.fingerprint) {
          add("TC_OUTDATED", { ...at, id, expected: item.fingerprint, actual: fingerprint });
        }
        if (!item.checked) add("TC_CATALOGUE_OUTDATED", { ...at, id });
      }
    }
  }

  for (const item of cases) {
    if (!item.checked || implemented.has(item.id)) continue;
    const able = Object.keys(sources).filter((source) => sources[source].includes(item.layer));
    if (able.every((source) => complete.has(source))) {
      add("TC_IMPLEMENTATION_MISSING", { file: item.file, line: item.line, id: item.id, expected: item.layer });
    }
  }

  return { diagnostics: [...diagnostics.values()], implemented };
}
