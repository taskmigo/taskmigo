import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { activeRequirementIds, parseRetirements, readRequirements } from "./requirement-identity.mjs";
import { caseIdSource, layerOf, sources, validateTraceability } from "./test-case-traceability.mjs";
import { readFeatures, validateCatalogueFeatures, validateTestFeatures } from "./test-case-features.mjs";
import { parseCaseRetirements, readHistory, validateCaseHistory } from "./test-case-history.mjs";
import { diagnostic, layers, parseCases, risks } from "./test-case-parser.mjs";
import { compareDiagnostics, describeDiagnostic, gaps, summary } from "./test-case-report.mjs";

export { layerOf, layers, risks, parseCases, parseCaseRetirements, validateCaseHistory };
export { describeDiagnostic, gaps, summary };
const idPattern = new RegExp(`^${caseIdSource}$`);
const isCatalogue = (path) => dirname(path) === "testing/cases" && path.endsWith(".feature");

/** Quoted text and code spans are literal values: their whitespace and symbols are part of the specification. */
const literal = /"(?:[^"\\]|\\.)*"|`[^`]*`/g;

function outsideLiterals(text, change) {
  const kept = [];
  const masked = text.replace(literal, (value) => `\u0000${kept.push(value) - 1}\u0000`);
  // eslint-disable-next-line no-control-regex
  return change(masked).replace(/\u0000(\d+)\u0000/g, (_, index) => kept[Number(index)]);
}

const collapse = (text) => outsideLiterals(text, (value) => value.replace(/\s+/g, " ")).trim();

/** Backticks in a title only mark a value as code, so they are presentation and not part of it. */
const plainTitle = (title) => collapse(title).replace(/`([^`]*)`/g, "$1");

/**
 * The canonical form of one specification. Only what a test has to prove is part of it: the title, the scenario with its
 * steps, tables and examples in their written order, and the layer. Status, risk, requirements, location and layout are
 * left out, so changing them never outdates an implementation.
 */
export function canonicalSpecification({ layer, title, scenario }) {
  return JSON.stringify([
    layer,
    plainTitle(title),
    scenario
      ? [
          scenario.outline,
          scenario.steps.map(({ keyword, text, table }) => [keyword, collapse(text), table ?? []]),
          scenario.examples.map(({ header, rows }) => [header, rows]),
        ]
      : null,
  ]);
}

/** 48 bits of SHA-256 as eight Base64URL characters. It detects changes and is not a security control. */
export function fingerprint(canonical) {
  return createHash("sha256").update(canonical, "utf8").digest().subarray(0, 6).toString("base64url");
}

export function validateCases(cases, requirements, retiredRequirements, retiredCases = new Map()) {
  const diagnostics = [];
  const active = new Map();
  for (const item of cases) {
    if (active.has(item.id)) {
      diagnostics.push(
        diagnostic("TC_ID_DUPLICATE", item.file, item.line, { id: item.id, actual: active.get(item.id) }),
      );
    } else active.set(item.id, `${item.file}:${item.line}`);

    if (retiredCases.has(item.id))
      diagnostics.push(diagnostic("TC_ID_RETIRED_REUSE", item.file, item.line, { id: item.id }));
    for (const requirement of item.requirements) {
      if (retiredRequirements.has(requirement)) {
        diagnostics.push(diagnostic("TC_REQUIREMENT_RETIRED", item.file, item.tagLine, { id: item.id, requirement }));
      } else if (!requirements.has(requirement)) {
        diagnostics.push(diagnostic("TC_REQUIREMENT_UNKNOWN", item.file, item.tagLine, { id: item.id, requirement }));
      }
    }
  }

  return diagnostics;
}

/** Reads every catalogue file with the registries it is validated against. */
export function readCatalogue(root) {
  const tracked = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  })
    .split("\0")
    .filter(Boolean);
  const catalogues = tracked
    .filter(isCatalogue)
    .sort()
    .map((path) => ({ name: basename(path, ".feature"), ...parseCases(path, readFileSync(join(root, path), "utf8")) }));
  const product = join(root, "docs/product");
  const retirementText = readFileSync(join(root, "docs/product/retired-requirements.json"), "utf8");
  const retiredRequirements = parseRetirements(retirementText);
  const registry = join(root, "testing/cases/retired-ids.json");
  const retiredCases = parseCaseRetirements(readFileSync(registry, "utf8"));
  const cases = catalogues
    .flatMap((catalogue) => catalogue.cases)
    .map((item) => ({ ...item, fingerprint: fingerprint(canonicalSpecification(item)) }));
  // A case in any other file of the directory would be in no gate.
  const others = new Set(["testing/cases/README.md", "testing/cases/retired-ids.json"]);
  const strays = tracked
    .filter((path) => path.startsWith("testing/cases/") && !isCatalogue(path) && !others.has(path))
    .filter((path) => existsSync(join(root, path)))
    .map((path) => diagnostic("TC_FILE_UNKNOWN", path, 1, { expected: "a .feature file" }));
  const catalogueDiagnostics = [...strays, ...catalogues.flatMap((catalogue) => catalogue.diagnostics)];
  const validationDiagnostics = validateCases(cases, activeRequirementIds(product), retiredRequirements, retiredCases);

  const features = readFeatures(root);

  return {
    catalogues,
    cases,
    features,
    diagnostics: [...catalogueDiagnostics, ...validationDiagnostics, ...validateCatalogueFeatures(cases, features)],
    documents: readRequirements(product),
    retiredCases,
  };
}

export function lookupFingerprint({ cases, diagnostics }, id) {
  const matches = cases.filter((item) => item.id === id);
  if (matches.length !== 1 || diagnostics.some((item) => item.id === id)) {
    const reason = !idPattern.test(id)
      ? "is not a Test Case ID"
      : matches.length
        ? "has catalogue errors"
        : "is not an active Test Case";
    throw new Error(`${id || "An empty value"} ${reason}.`);
  }
  const [{ layer, fingerprint: value }] = matches;
  return { id, layer, fingerprint: value, reference: `testcase:${id}:${value}` };
}

async function main(argv) {
  const { values } = parseArgs({
    args: argv,
    options: {
      fingerprint: { type: "string" },
      gaps: { type: "boolean" },
      mode: { type: "string" },
      trace: { type: "boolean" },
      source: { type: "string", multiple: true },
    },
  });
  const root = fileURLToPath(new URL("../../", import.meta.url));
  const data = readCatalogue(root);
  const agent = values.mode === "agent";

  if (values.fingerprint !== undefined) {
    const found = lookupFingerprint(data, values.fingerprint);
    const lines = [
      `Test Case: ${found.id}`,
      `Layer: ${found.layer}`,
      `Fingerprint: ${found.fingerprint}`,
      `Reference: ${found.reference}`,
    ];
    process.stdout.write((agent ? JSON.stringify(found) : lines.join("\n")) + "\n");
    return;
  }

  const base = process.env["TEST_CASE_BASE"];
  const diagnostics = [...data.diagnostics, ...(base ? readHistory(root, base, data) : [])];
  let implemented;
  let skipped = [];
  if (values.trace || values.source) {
    const requested = values.source ?? Object.keys(sources);
    const unknown = requested.filter((source) => !Object.hasOwn(sources, source));
    if (unknown.length)
      throw new Error(`Unknown source ${unknown.join(", ")}. Use ${Object.keys(sources).join(", ")}.`);
    const asked = new Set(requested);
    skipped = Object.keys(sources).filter((source) => !asked.has(source));
    const { discover } = await import("./test-case-discovery.mjs");
    const evidence = discover(root, requested);
    const result = validateTraceability({ cases: data.cases, retiredCases: data.retiredCases, evidence, skipped });
    diagnostics.push(...result.diagnostics);
    diagnostics.push(...validateTestFeatures({ cases: data.cases, features: data.features, evidence }));
    implemented = result.implemented.size;
  }
  diagnostics.sort(compareDiagnostics);
  if (diagnostics.length) process.exitCode = 1;

  if (agent) {
    for (const item of diagnostics) process.stdout.write(JSON.stringify(item) + "\n");
    process.stdout.write(
      JSON.stringify({
        status: diagnostics.length ? "failed" : "passed",
        cases: data.cases.length,
        ...(implemented === undefined ? {} : { implemented, skipped }),
        errors: diagnostics.length,
      }) + "\n",
    );
    return;
  }

  for (const item of diagnostics) process.stderr.write(describeDiagnostic(item) + "\n");
  process.stdout.write("## Test cases\n\n" + summary(data.catalogues, data.documents, root) + "\n");
  if (implemented !== undefined) {
    process.stdout.write(`\nDiscovery found references to ${implemented} of ${data.cases.length} cases.\n`);
    if (skipped.length) {
      process.stdout.write(`Not discovered: ${skipped.join(", ")}. Missing implementations there are not judged.\n`);
    }
  }
  if (values.gaps) process.stdout.write("\n### Missing\n\n" + gaps(data.catalogues) + "\n");
}

if (import.meta.main ?? process.argv[1] === fileURLToPath(import.meta.url)) {
  await main(process.argv.slice(2)).catch((error) => {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  });
}
