import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { AstBuilder, Errors, GherkinClassicTokenMatcher, Parser } from "@cucumber/gherkin";
import { IdGenerator } from "@cucumber/messages";

import { activeRequirementIds, parseRetirements, readRequirements, scanRequirements } from "./requirement-identity.mjs";
import { caseIdSource, layerOf, sources, validateTraceability } from "./test-case-traceability.mjs";
import { readFeatures, validateCatalogueFeatures, validateTestFeatures } from "./test-case-features.mjs";

export { layerOf };
export const layers = ["unit", "integration", "browser", "visual", "e2e"];
export const risks = ["high", "medium", "low"];
const idPattern = new RegExp(`^${caseIdSource}$`);
const caseStart = new RegExp(`^${caseIdSource}`);
const caseNamePattern = new RegExp(`^(${caseIdSource}): (.+)$`);
/** #759: IDs from before the file prefixes. Only the retirement registry and older revisions still hold them. */
const legacyIdSource = String.raw`TKT-\d{3}`;
const legacyIdPattern = new RegExp(`^${legacyIdSource}$`);
/** Revisions from before the .feature files hold the cases as Markdown task items. */
const markdownCasePattern = new RegExp(`^- \\[[ x]\\] (${caseIdSource}|${legacyIdSource}): `, "gm");
const isCatalogue = (path) => dirname(path) === "testing/cases" && path.endsWith(".feature");
const prefixOf = (file) => `${basename(file, ".feature").toUpperCase()}-TC-`;
const featureTag = /^@feature\/([a-z]+(?:-[a-z]+)*)$/;
const requirementPattern = /^[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*-(?:BR|FR|UI|AC)-\d{4}$/;

const diagnostic = (code, file, line, values = {}) => ({ code, file, line, ...values });
const message = (item) => `${item.code}${item.id ? ` ${item.id}` : ""} at ${item.file}:${item.line}`;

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

function parseDocument(source) {
  const parser = new Parser(new AstBuilder(IdGenerator.incrementing()), new GherkinClassicTokenMatcher());
  return parser.parse(source);
}

/** A row whose last `|` is not the end of its line. The parser would leave the rest out, and so would the fingerprint. */
const unclosedRow = /^\s*\|(?!(?:(?:\\.|[^\\|])*\|)+\s*$)/;

const normalizeName = (value) =>
  value
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** A description is free text that no fingerprint holds, so it is reported where it starts. */
function descriptionLine(lines, after) {
  return lines.findIndex((text, index) => index >= after && /^\s*[^\s#]/.test(text)) + 1;
}

/** The steps and examples of one scenario, or undefined for a case that its name specifies completely. */
function readScenario({ id, file, line, node, title, diagnostics }) {
  const invalid = (at, values) => diagnostics.push(diagnostic("TC_GHERKIN_INVALID", file, at, { id, ...values }));
  const outline = node.keyword === "Scenario Outline";
  if (!outline && node.steps.length === 0 && node.examples.length === 0) return undefined;

  const steps = node.steps.map((step) => {
    const keyword = step.keyword.trim();
    if (keyword === "*" || !step.text || step.docString) {
      invalid(step.location.line, { actual: step.docString ? "doc string" : `${keyword} ${step.text}`.trim() });
    }
    const table = step.dataTable?.rows.map((row) => row.cells.map((cell) => cell.value));
    return { keyword, text: step.text, line: step.location.line, ...(table ? { table } : {}) };
  });
  const examples = node.examples.map((example) => {
    if (example.keyword !== "Examples" || example.name || example.description || example.tags.length) {
      invalid(example.location.line, { actual: "Examples takes no name, description or tag" });
    }
    return {
      header: example.tableHeader?.cells.map((cell) => cell.value),
      rows: example.tableBody.map((row) => row.cells.map((cell) => cell.value)),
      line: example.location.line,
    };
  });

  for (const keyword of ["When", "Then"]) {
    if (!steps.some((step) => step.keyword === keyword)) invalid(line, { expected: `at least one ${keyword} step` });
  }
  if (steps.some(({ text }) => normalizeName(text) === normalizeName(title))) {
    diagnostics.push(diagnostic("TC_GHERKIN_REPEATS_TITLE", file, line, { id }));
  }

  let exampleRows = 0;
  const validExamples = [];
  for (const example of examples) {
    if (
      !example.header?.length ||
      example.header.some((name) => !name) ||
      new Set(example.header).size !== example.header.length
    ) {
      invalid(example.line, { actual: "invalid Examples header" });
      continue;
    }
    validExamples.push(example);
    exampleRows += example.rows.length;
  }
  if (outline && (examples.length === 0 || exampleRows === 0)) {
    diagnostics.push(
      diagnostic("TC_GHERKIN_EXAMPLES_MISSING", file, line, {
        id,
        expected: "at least one Examples row",
        actual: exampleRows,
      }),
    );
  }
  if (!outline && examples.length > 0) invalid(line, { actual: "Examples requires Scenario Outline" });

  const values = [
    ...steps.flatMap(({ text, table }) => [text, ...(table ?? []).flat()]),
    ...examples.flatMap(({ rows }) => rows.flat()),
  ];
  const placeholders = new Set(values.flatMap((value) => [...value.matchAll(/<([^<>]+)>/g)].map((match) => match[1])));
  const missing = (at, field) => diagnostics.push(diagnostic("TC_GHERKIN_PARAMETER_MISSING", file, at, { id, field }));
  if (validExamples.length === 0) {
    for (const name of placeholders) missing(line, name);
  }
  for (const example of validExamples) {
    const headers = new Set(example.header);
    for (const name of placeholders) if (!headers.has(name)) missing(example.line, name);
    for (const name of headers) {
      if (!placeholders.has(name))
        diagnostics.push(diagnostic("TC_GHERKIN_PARAMETER_UNUSED", file, example.line, { id, field: name }));
    }
  }
  return { outline, steps, examples };
}

/** Reads the tags of one case into it. The features stand first, then @smoke, then the other tags. */
function readTags(item, tags, diagnostics) {
  const { id, file, tagLine } = item;
  const report = (code, values) => diagnostics.push(diagnostic(code, file, tagLine, { id, ...values }));
  const seen = new Set();
  const reqs = [];
  const layerTags = [];
  const riskTags = [];
  let others = false;
  for (const tag of tags) {
    const feature = featureTag.exec(tag)?.[1];
    const selection = feature !== undefined || tag === "@smoke";
    if (selection && (others || (feature !== undefined && item.smoke))) report("TC_METADATA_ORDER", { actual: tag });
    others ||= !selection;
    if (!selection && !/^@[A-Za-z0-9-]+$/.test(tag)) {
      report("TC_METADATA_UNKNOWN", { actual: tag });
      continue;
    }
    if (seen.has(tag)) report("TC_METADATA_DUPLICATE", { actual: tag.slice(1) });
    seen.add(tag);
    const value = tag.slice(1);
    if (feature !== undefined) item.features.push(feature);
    else if (tag === "@smoke") item.smoke = true;
    else if (tag === "@automated") item.automated = true;
    else if (value === "none" || requirementPattern.test(value)) reqs.push(value);
    else if (layers.includes(value)) layerTags.push(value);
    else if (risks.includes(value)) riskTags.push(value);
    else report("TC_METADATA_UNKNOWN", { actual: tag });
  }

  if (reqs.length === 0) report("TC_METADATA_MISSING", { field: "requirement" });
  if (reqs.includes("none") && reqs.length > 1) {
    report("TC_METADATA_CONFLICT", { field: "requirement", actual: reqs });
  }
  for (const [field, found] of [
    ["layer", layerTags],
    ["risk", riskTags],
  ]) {
    if (found.length === 0) report("TC_METADATA_MISSING", { field });
    if (found.length > 1) report("TC_METADATA_CONFLICT", { field, actual: found });
  }
  item.requirements = reqs.filter((value) => value !== "none");
  item.layer = layerTags[0];
  item.risk = riskTags[0];
}

/** Parse one catalogue file and collect line-addressed schema diagnostics. */
export function parseCases(file, text) {
  const cases = [];
  const diagnostics = [];
  const result = (extra) => ({ cases, diagnostics, errors: diagnostics.map(message), ...extra });
  const invalid = (line, values) => diagnostics.push(diagnostic("TC_GHERKIN_INVALID", file, line, values));
  const lines = text.split(/\r?\n/);

  let document;
  try {
    document = parseDocument(text);
  } catch (error) {
    if (!(error instanceof Errors.GherkinException)) throw error;
    for (const { location, message: reason } of error.errors ?? [error]) {
      invalid(location.line, { actual: reason.replace(/^\(\d+:\d+\): /, "") });
    }
    // No case of the file is known, so nothing can be said about which ones it still holds.
    return result({ unreadable: true });
  }

  const { feature, comments } = document;
  if (!feature) {
    invalid(1, { expected: "a Feature" });
    return result({ unreadable: true });
  }
  // What the parser accepts beyond the format would be left out of the fingerprint, so it is reported.
  for (const [index, row] of lines.entries()) {
    if (unclosedRow.test(row)) invalid(index + 1, { actual: row.trim() });
  }
  for (const comment of comments) invalid(comment.location.line, { actual: comment.text.trim() });
  if (feature.language !== "en") invalid(1, { actual: `language ${feature.language}` });
  for (const tag of feature.tags) invalid(tag.location.line, { actual: tag.name });
  // The parser drops a comment at the end of a tag line, and reads a misspelled case here as part of the description.
  for (const [index, row] of lines.entries()) {
    if (/^\s*@.*\s#/.test(row)) invalid(index + 1, { actual: row.trim() });
  }
  for (const row of (feature.description ?? "").split("\n")) {
    if (/^\s*(?:Scenario|Example|Rule)\b[^:]*:/.test(row) || new RegExp(`${caseIdSource}:`).test(row)) {
      invalid(lines.indexOf(row, feature.location.line) + 1, { actual: row.trim() });
    }
  }

  const readCase = (node, rule) => {
    const line = node.location.line;
    const match = caseNamePattern.exec(node.name);
    if (!match) {
      const rawId = /^(\S+): /.exec(node.name)?.[1];
      diagnostics.push(
        diagnostic(rawId ? "TC_ID_MALFORMED" : "TC_ID_MISSING", file, line, {
          ...(rawId ? { id: rawId } : {}),
          expected: `Scenario: ${prefixOf(file)}0001: Name.`,
        }),
      );
      return;
    }

    const [, id, title] = match;
    const item = {
      automated: false,
      rule,
      features: [],
      smoke: false,
      id,
      layer: undefined,
      line,
      tagLine: node.tags[0]?.location.line ?? line,
      requirements: [],
      risk: undefined,
      scenario: undefined,
      title: title.trim(),
      file,
    };
    cases.push(item);

    if (!rule) diagnostics.push(diagnostic("TC_RULE_MISSING", file, line, { id }));
    if (!item.title || caseStart.test(item.title)) diagnostics.push(diagnostic("TC_NAME_MISSING", file, line, { id }));
    if (node.keyword !== "Scenario" && node.keyword !== "Scenario Outline") {
      invalid(line, { id, expected: "Scenario or Scenario Outline", actual: node.keyword });
    }
    if (node.description) {
      const start = descriptionLine(lines, line);
      invalid(start, { id, actual: lines[start - 1].trim() });
    }
    readTags(
      item,
      node.tags.map((tag) => tag.name),
      diagnostics,
    );
    item.scenario = readScenario({ id, file, line, node, title: item.title, diagnostics });
  };

  const readChildren = (children, rule) => {
    for (const { scenario, rule: nested, background } of children) {
      if (scenario) readCase(scenario, rule);
      if (background) invalid(background.location.line, { actual: "Background:" });
      if (!nested) continue;
      for (const tag of nested.tags) invalid(tag.location.line, { actual: tag.name });
      if (nested.description) {
        const start = descriptionLine(lines, nested.location.line);
        invalid(start, { actual: lines[start - 1].trim() });
      }
      readChildren(nested.children, nested.name.trim());
    }
  };
  readChildren(feature.children);

  return result();
}

/** A retirement never changes, so one recorded before the file prefixes keeps its old IDs. */
const isRecordedId = (id) => idPattern.test(id) || legacyIdPattern.test(id);
const recordedKeyPattern = new RegExp(`"(${caseIdSource}|${legacyIdSource})"\\s*:`, "g");

/** A group shares one issue and reason, and maps each retired ID to its replacements. */
function expandGroup(group) {
  if (!group?.ids) return [group];
  const { issue, reason, ids, ...unknown } = group;
  if (Object.keys(unknown).length || !Object.keys(ids).length) {
    throw new Error("Invalid Test Case retirement group: " + JSON.stringify({ issue, reason }));
  }
  return Object.entries(ids).map(([id, replacedBy]) => ({ id, issue, reason, replacedBy }));
}

export function parseCaseRetirements(text) {
  const data = JSON.parse(text);
  if (!data || Object.keys(data).join(",") !== "retired" || !Array.isArray(data.retired)) {
    throw new Error("Test Case retirement registry must contain only a retired array.");
  }
  const entries = new Map();
  // JSON.parse keeps only the last of two equal keys, so a repeated ID has to be found in the text.
  const keys = [...text.matchAll(recordedKeyPattern)].map((match) => match[1]);
  const repeated = keys.find((id, index) => keys.indexOf(id) !== index);
  if (repeated) throw new Error("Invalid or duplicate Test Case retirement: " + repeated);
  for (const entry of data.retired.flatMap(expandGroup)) {
    if (
      !entry ||
      Object.keys(entry).sort().join(",") !== "id,issue,reason,replacedBy" ||
      typeof entry.id !== "string" ||
      !isRecordedId(entry.id) ||
      !Number.isSafeInteger(entry.issue) ||
      entry.issue <= 0 ||
      typeof entry.reason !== "string" ||
      !entry.reason.trim() ||
      !Array.isArray(entry.replacedBy) ||
      entry.replacedBy.some((id) => typeof id !== "string" || !isRecordedId(id) || id === entry.id) ||
      new Set(entry.replacedBy).size !== entry.replacedBy.length ||
      entries.has(entry.id)
    ) {
      throw new Error("Invalid or duplicate Test Case retirement: " + JSON.stringify(entry));
    }
    entries.set(entry.id, entry);
  }
  return entries;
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

export function validateCaseHistory(baseIds, currentIds, previousRetirements, retirements) {
  const diagnostics = [];
  for (const id of baseIds) {
    if (!currentIds.has(id) && !retirements.has(id))
      diagnostics.push(diagnostic("TC_ID_REMOVED", "testing/cases/retired-ids.json", 1, { id }));
  }
  for (const [id, previous] of previousRetirements) {
    const current = retirements.get(id);
    if (!current || JSON.stringify(current) !== JSON.stringify(previous)) {
      diagnostics.push(diagnostic("TC_RETIREMENT_CHANGED", "testing/cases/retired-ids.json", 1, { id }));
    }
  }
  for (const [id] of retirements) {
    if (!previousRetirements.has(id) && !baseIds.has(id)) {
      diagnostics.push(diagnostic("TC_RETIREMENT_UNKNOWN", "testing/cases/retired-ids.json", 1, { id }));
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

export function summary(catalogues, documents = {}, root = process.cwd()) {
  const rows = catalogues.map(({ name, cases }) => {
    const missing = cases.filter((item) => !item.automated);
    return [
      name,
      cases.length,
      cases.length - missing.length,
      ...risks.map((risk) => missing.filter((item) => item.risk === risk).length),
    ];
  });
  const total = rows.reduce((sum, row) => sum.map((value, index) => value + (row[index + 1] ?? 0)), [0, 0, 0, 0, 0]);
  const table = [
    ["Capability", "Cases", "Automated", "Missing: high", "Missing: medium", "Missing: low"],
    ["---", "---:", "---:", "---:", "---:", "---:"],
    ...rows,
    ["**Total**", ...total],
  ];
  const output = table.map((row) => "| " + row.join(" | ") + " |").join("\n");
  if (Object.keys(documents).length === 0) return output;

  const covered = new Set(catalogues.flatMap(({ cases }) => cases.flatMap((item) => item.requirements)));
  const active = scanRequirements(documents).owners;
  const uncovered = [...active.keys()].filter((id) => !covered.has(id)).sort();
  const lines = uncovered.length
    ? uncovered.map((id) => {
        const [file, line] = /^(.*):(\d+)$/.exec(active.get(id))?.slice(1) ?? [active.get(id), "1"];
        return `- ${id} (${relative(root, file).split(sep).join("/")}:${line})`;
      })
    : ["- None"];
  return `${output}\n\n### Active requirements without cases\n\n${lines.join("\n")}`;
}

export function gaps(catalogues) {
  return risks
    .flatMap((risk) =>
      catalogues.flatMap(({ name, cases }) =>
        cases
          .filter((item) => !item.automated && item.risk === risk)
          .map((item) => `- ${risk}, ${item.layer}: ${name}, ${item.rule}: ${item.title}`),
      ),
    )
    .join("\n");
}

/** The history rules compare this revision's catalogue and retirement registry with those of `base`. */
function readHistory(root, base, data) {
  if (data.catalogues.some(({ unreadable }) => unreadable)) return [];
  const registry = "testing/cases/retired-ids.json";
  if (!/^[a-f0-9]{40}$/.test(base) || /^0+$/.test(base)) {
    return [diagnostic("TC_BASE_INVALID", registry, 1, { actual: base })];
  }
  const git = (...args) =>
    execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  try {
    const paths = git("ls-tree", "-r", "--name-only", base, "--", "testing/cases").split("\n");
    const previous = paths.includes(registry) ? parseCaseRetirements(git("show", `${base}:${registry}`)) : new Map();
    // The parser reads a .feature file, so that the history knows every case that the catalogue did.
    const previousIds = paths
      .filter((path) => dirname(path) === "testing/cases" && basename(path) !== "README.md")
      .flatMap((path) => {
        if (isCatalogue(path)) {
          const { cases, unreadable } = parseCases(path, git("show", `${base}:${path}`));
          if (unreadable) throw new Error(`${path} of the base is not Gherkin`);
          return cases.map(({ id }) => id);
        }
        if (!path.endsWith(".md")) return [];
        return [...git("show", `${base}:${path}`).matchAll(markdownCasePattern)].map((match) => match[1]);
      });
    const ids = new Set(data.cases.map(({ id }) => id));
    const known = new Set(previousIds);
    // A moved case keeps its ID, so only a new one has to carry the name of its file.
    const misplaced = data.cases
      .filter(({ id, file }) => !known.has(id) && !id.startsWith(prefixOf(file)))
      .map(({ id, file, line }) => diagnostic("TC_ID_PREFIX", file, line, { id, expected: prefixOf(file) }));
    return [...validateCaseHistory(known, ids, previous, data.retiredCases), ...misplaced];
  } catch (error) {
    return [diagnostic("TC_BASE_UNAVAILABLE", registry, 1, { actual: error.message })];
  }
}

function compareDiagnostics(left, right) {
  return (
    left.file.localeCompare(right.file) ||
    (left.line ?? 0) - (right.line ?? 0) ||
    left.code.localeCompare(right.code) ||
    JSON.stringify(left).localeCompare(JSON.stringify(right))
  );
}

/** One block for a person or a Coding Agent: what is wrong, where, and what to do about it. */
export function describeDiagnostic(item) {
  const fingerprints = item.code === "TC_OUTDATED";
  const fields = [
    ["Test Case", item.id],
    ["Implementation", item.test],
    ["Location", item.line ? `${item.file}:${item.line}` : item.file],
    ["Requirement", item.requirement],
    ["Field", item.field],
    [fingerprints ? "Expected fingerprint" : "Expected", item.expected],
    [fingerprints ? "Declared fingerprint" : "Actual", item.actual],
  ]
    .filter(([, value]) => value !== undefined)
    .map(([label, value]) => `  ${label}: ${typeof value === "string" ? value : JSON.stringify(value)}`);
  return [item.code, ...fields, ...(item.hint ? [`  ${item.hint}`] : [])].join("\n");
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
