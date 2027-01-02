// Commands for the design document. Run `pnpm run <command>` in design/; see README.md.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";

import { checkDocument } from "./model/checks.mjs";
import { diff } from "./model/diff.mjs";
import { label, library } from "./model/library.mjs";
import { usedNames } from "./model/tree.mjs";
import { applyOperations, exportImages, readModel, report as reportOf, substitutedFonts } from "./openpencil.mjs";
import { documentPath, project, readJson, readText, root } from "./project.mjs";
import { checkCss } from "./tokens/css.mjs";
import { desired } from "./tokens/desired.mjs";
import { plan } from "./tokens/plan.mjs";

const { positionals, values: options } = parseArgs({
  allowPositionals: true,
  options: { check: { type: "boolean" }, file: { type: "string" }, out: { type: "string" } },
});
const [command, argument] = positionals;
const file = resolve(options.file ?? join(root, documentPath));
const out = resolve(options.out ?? join(root, "design/results"));

const mapping = () => readJson("design/tokens/css-mapping.json");

function tokenPlan(model) {
  const { colors, derived } = mapping();
  const cssNames = { ...colors };
  const notes = {};
  for (const [role, rule] of Object.entries(derived)) {
    cssNames[role] = rule.property;
    notes[role] =
      `Reference swatch of ${rule.of} mixed in OKLab with ${rule.amount * 100}% ${rule.with}. Derived at runtime.`;
  }
  return plan(model, desired(readText("DESIGN.md"), cssNames, notes), usedNames(model));
}

const oneLine = (text) => text.replace(/[\u0000-\u001f]+/g, " ");
// Names come from the document, so the report shows them as code.
const code = (text) => "`" + oneLine(String(text)).replaceAll("`", "'") + "`";

const describe = (operation) => `${operation.op} ${operation.name}`;

function sync() {
  const { operations, conflicts } = tokenPlan(readModel(file));
  if (conflicts.length > 0) return conflicts;
  if (operations.length === 0) {
    console.log("The design document holds the tokens of DESIGN.md.");
    return [];
  }
  if (options.check) return operations.map((operation) => `Stale: ${describe(operation)}`);
  applyOperations(file, operations);
  console.log(operations.map(describe).join("\n"));
  const rest = tokenPlan(readModel(file)).operations;
  return rest.map((operation) => `Did not apply: ${describe(operation)}`);
}

// Errors block; warnings are advice.
function lint() {
  const output = reportOf(["lint", file, "--preset", "strict", "--json"]);
  const report = JSON.parse(output.slice(output.indexOf("\n{") + 1 || output.indexOf("{")));
  const describeMessage = (item) => oneLine(`${item.ruleId}: ${item.nodePath.join(" / ")}: ${item.message}`);
  const warnings = report.messages.filter((item) => item.severity !== "error");
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, "lint-advice.txt"), warnings.map(describeMessage).join("\n") + "\n");
  const counts = Map.groupBy(warnings, (item) => item.ruleId);
  for (const [rule, found] of counts) console.log(`Lint advice: ${rule} (${found.length})`);
  return report.messages.filter((item) => item.severity === "error").map(describeMessage);
}

function check() {
  const model = readModel(file);
  const { operations, conflicts } = tokenPlan(model);
  return [
    ...conflicts,
    ...operations.map((operation) => `Stale token: ${describe(operation)}; run "pnpm run sync"`),
    ...checkCss(readText("DESIGN.md"), readText(mapping().theme), mapping()),
    ...checkDocument(model, project()),
    ...lint(),
  ];
}

// An index of the library by owning package, made from the document itself.
function list() {
  const { items } = library(readModel(file));
  const packages = Map.groupBy(items, (item) => item.meta.package ?? "unknown");
  for (const [name, owned] of packages) {
    console.log(name);
    for (const item of owned) {
      const { classification, export: entry, route, source } = item.meta;
      console.log(`  ${label(item)} [${classification ?? "screen"}] ${entry ?? route ?? ""} ${source ?? ""}`);
    }
  }
  return [];
}

const slug = (text) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

function render(source, directory, nodes) {
  mkdirSync(directory, { recursive: true });
  if (nodes.length === 0) return;
  const substituted = substitutedFonts(source);
  if (substituted.length > 0) throw new Error(`Font substitution: ${substituted.join(", ")}`);
  const images = exportImages(
    source,
    nodes.map((node) => node.nodeId),
  );
  for (const { nodeId, name } of nodes) {
    writeFileSync(join(directory, slug(name) + ".png"), images.get(nodeId));
    console.log("Rendered " + name);
  }
}

const topLevel = (model) => library(model).items.map((item) => ({ nodeId: item.node.id, name: label(item) }));

const emptyModel = { collections: [], variables: [], textStyles: [], pages: [] };

// `base` is a document file or a Git revision. A revision without the document compares with an empty one.
function compare(base) {
  const directory = mkdtempSync(join(tmpdir(), "design-base-"));
  try {
    let previous = resolve(base);
    if (!base.endsWith(".fig")) {
      const git = (...args) => execFileSync("git", ["-C", root, ...args], { maxBuffer: 512 * 1024 * 1024 });
      git("rev-parse", "--verify", "--quiet", `${base}^{commit}`);
      previous = undefined;
      if (git("ls-tree", "--name-only", base, "--", documentPath).length > 0) {
        previous = join(directory, "base.fig");
        writeFileSync(previous, git("show", `${base}:${documentPath}`));
      }
    }
    const before = previous ? readModel(previous) : emptyModel;
    const head = readModel(file);
    const report = diff(before, head);
    // The report describes the properties that the dump reads. A changed file without a described change still gets
    // its images, so that nothing passes unseen.
    const undescribed =
      previous !== undefined &&
      !readFileSync(previous).equals(readFileSync(file)) &&
      [report.tokens, report.items].every((group) => Object.values(group).every((keys) => keys.length === 0));
    const affected = undescribed ? topLevel(head) : report.affected;
    const lines = [];
    if (undescribed) lines.push("The file changed in a way that this report does not describe. Compare the images.");
    for (const [title, group] of [
      ["Tokens", report.tokens],
      ["Components and screens", report.items],
    ]) {
      for (const kind of ["added", "removed", "changed"]) {
        if (group[kind].length > 0) lines.push(`- ${title} ${kind}: ${group[kind].map(code).join(", ")}`);
      }
    }
    if (report.affected.length > 0) {
      lines.push("", "Affected designs and their production source:", "");
      for (const item of report.affected) lines.push(`- ${code(item.name)}: ${code(item.source ?? "no source")}`);
    }
    mkdirSync(out, { recursive: true });
    const text = `# Design changes\n\n${lines.length > 0 ? lines.join("\n") : "No design changes."}\n`;
    writeFileSync(join(out, "changes.md"), text);
    console.log(text);
    const changed = new Set(affected.map((item) => item.name));
    render(file, join(out, "after"), affected);
    if (previous)
      render(
        previous,
        join(out, "before"),
        topLevel(before).filter((item) => changed.has(item.name)),
      );
  } finally {
    rmSync(directory, { recursive: true });
  }
  return [];
}

const commands = {
  sync,
  check,
  list,
  render: () => (render(file, out, topLevel(readModel(file))), []),
  diff: () => compare(argument ?? "origin/next"),
};

if (!commands[command]) {
  console.error(`Commands: ${Object.keys(commands).join(", ")}`);
  process.exit(2);
}
const problems = commands[command]();
if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
