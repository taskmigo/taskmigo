/** What may never be lost between revisions: the IDs of the catalogue and its retirement registry. */
import { execFileSync } from "node:child_process";
import { basename, dirname } from "node:path";

import { diagnostic, parseCases, prefixOf } from "./test-case-parser.mjs";
import { caseIdSource } from "./test-case-traceability.mjs";

/** #759: IDs from before the file prefixes. Only the retirement registry and older revisions still hold them. */
const legacyIdSource = String.raw`TKT-\d{3}`;
const recordedIdPattern = new RegExp(`^(?:${caseIdSource}|${legacyIdSource})$`);
/** Revisions from before the .feature files hold the cases as Markdown task items. */
const markdownCasePattern = new RegExp(`^- \\[[ x]\\] (${caseIdSource}|${legacyIdSource}): `, "gm");

/** A retirement never changes, so one recorded before the file prefixes keeps its old IDs. */
const isRecordedId = (id) => recordedIdPattern.test(id);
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

/** The history rules compare this revision's catalogue and retirement registry with those of `base`. */
export function readHistory(root, base, data) {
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
        if (path.endsWith(".feature")) {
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
