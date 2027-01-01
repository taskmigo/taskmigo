/** Reads one .feature file of the Test Case catalogue into its cases. */
import { basename } from "node:path";

import { AstBuilder, Errors, GherkinClassicTokenMatcher, Parser } from "@cucumber/gherkin";
import { IdGenerator } from "@cucumber/messages";

import { caseIdSource } from "./test-case-traceability.mjs";

export const layers = ["unit", "integration", "browser", "visual", "e2e"];
export const risks = ["high", "medium", "low"];
/** The browser profiles that the test of a browser case can run on: with a mouse, and with touch. */
export const profiles = ["fine", "touch"];
export const prefixOf = (file) => `${basename(file, ".feature").toUpperCase()}-TC-`;
export const diagnostic = (code, file, line, values = {}) => ({ code, file, line, ...values });
const message = (item) => `${item.code}${item.id ? ` ${item.id}` : ""} at ${item.file}:${item.line}`;
const caseStart = new RegExp(`^${caseIdSource}`);
const caseNamePattern = new RegExp(`^(${caseIdSource}): (.+)$`);
const featureTag = /^@feature\/([a-z]+(?:-[a-z]+)*)$/;
const profileTag = /^@browser:([a-z]+)$/;
const requirementPattern = /^[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*-(?:BR|FR|UI|AC)-\d{4}$/;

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
    const profile = profileTag.exec(tag)?.[1];
    if (!selection && !profiles.includes(profile) && !/^@[A-Za-z0-9-]+$/.test(tag)) {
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
    else if (profile !== undefined) item.profiles.push(profile);
    else if (layers.includes(value)) layerTags.push(value);
    else if (risks.includes(value)) riskTags.push(value);
    else report("TC_METADATA_UNKNOWN", { actual: tag });
  }

  // A profile tag names the browser layer as well. The layer alone would not say which profile runs the test.
  if (layerTags.includes("browser")) {
    report("TC_METADATA_UNKNOWN", { actual: "@browser", expected: "@browser:fine or @browser:touch" });
  } else if (item.profiles.length > 0) layerTags.push("browser");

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
      profiles: [],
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
