/**
 * Compares the catalogue (expected ID, fingerprint and layer) with the references that the runners' native discovery
 * reports. It says which specification an implementation declares, never whether the test passes or asserts it.
 */

/** The layers that the tests of each discovery source can have. */
export const sources = {
  vitest: ["unit", "integration", "browser"],
  junit: ["unit", "integration"],
  "playwright-e2e": ["e2e"],
  "playwright-visual": ["visual"],
};

/** The layer that owns a test, by the name of its file. */
export function layerOf(path) {
  if (/^e2e\/tests\/.+\.e2e\.spec\.ts$/.test(path)) return "e2e";
  if (/^visual\/screens\/.+\.visual\.spec\.ts$/.test(path)) return "visual";
  if (!/^client\/.+\.test\.tsx?$/.test(path)) return undefined;
  return /\.(unit|integration|browser)\.test\.tsx?$/.exec(path)?.[1];
}

/** A key, annotation type or tag prefix that was meant to be `testcase`, which discovery must not pass over. */
export const isAlias = (key) => key !== "testcase" && /^(tc|test[-_ ]?cases?)$/i.test(key);

/**
 * #759: the name of the catalogue file, then a number of that file, so that features do not share one sequence. Each
 * number keeps one spelling.
 */
export const caseIdSource = String.raw`[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*-TC-(?:\d{4}|[1-9]\d{4,})`;

/** A tag that starts with a case ID was meant to be a reference, but lost its prefix. */
export const isBareReference = (tag) => new RegExp(`^${caseIdSource}(:|$)`).test(tag);

const hints = {
  TC_CATALOGUE_OUTDATED:
    "Ask Quality Control to review this test and tag the case @automated, or remove the reference.",
  TC_EVIDENCE_INCOMPLETE: "Fix the discovery problem. Missing implementations are not judged until it succeeds.",
  TC_FINGERPRINT_MISSING: "Review the specification, then declare testcase:<ID>:<fingerprint>. See --fingerprint <ID>.",
  TC_IMPLEMENTATION_MISSING:
    "Declare the reviewed reference on the test that proves this case, or remove @automated from the case.",
  TC_LAYER_MISMATCH: "Prove the case at its own layer, or ask Quality Control to change the layer.",
  TC_OUTDATED: "Review the current specification and this test before updating the fingerprint.",
  TC_REF_ALIAS: "Use testcase as the only Test Case key, annotation type or tag prefix, spelled like that.",
  TC_REF_MALFORMED:
    "Declare <ID>:<fingerprint> with the framework's testcase metadata, for example TICKETS-TC-0001:k7P2mX9a.",
  TC_REF_RETIRED: "Move the reference to an active case, or remove it.",
  TC_REF_UNKNOWN: "Use the ID of an active case in testing/cases.",
};

const referencePattern = new RegExp(`^(${caseIdSource}):([A-Za-z0-9_-]{8})$`);

export function parseReference(value) {
  if (typeof value !== "string") return { problem: "TC_REF_MALFORMED" };
  const reference = referencePattern.exec(value);
  if (reference) return { id: reference[1], fingerprint: reference[2] };
  const bare = new RegExp(`^(${caseIdSource}):?$`).exec(value);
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
        if (!item.automated) add("TC_CATALOGUE_OUTDATED", { ...at, id });
      }
    }
  }

  for (const item of cases) {
    if (!item.automated || implemented.has(item.id)) continue;
    const able = Object.keys(sources).filter((source) => sources[source].includes(item.layer));
    if (able.every((source) => complete.has(source))) {
      add("TC_IMPLEMENTATION_MISSING", { file: item.file, line: item.line, id: item.id, expected: item.layer });
    }
  }

  return { diagnostics: [...diagnostics.values()], implemented };
}
