// Project rules that OpenPencil's own lint does not know: ownership, reuse, references and token binding.
import { groups, label, library, uses } from "./library.mjs";
import { layers } from "./tree.mjs";

const masterTypes = ["COMPONENT", "COMPONENT_SET"];

function checkPages(model, problems) {
  const names = model.pages.map((page) => page.name);
  const expected = groups.map((group) => group.page);
  if (JSON.stringify(names) !== JSON.stringify(expected)) {
    problems.push(`The pages must be ${expected.join(", ")}; found ${names.join(", ")}`);
  }
}

function checkOwnership(item, project, problems) {
  const { meta, level } = item;
  const where = label(item);
  const missing = groups[level].keys.filter((key) => !meta[key]);
  if (missing.length > 0) {
    problems.push(`${where}: metadata lacks ${missing.join(", ")}`);
    return;
  }
  const shared = meta.package === "@taskmigo/ui";
  if (level === 0 && !shared) problems.push(`${where}: Shared UI holds @taskmigo/ui only, not ${meta.package}`);
  if (level === 1 && shared) problems.push(`${where}: an @taskmigo/ui component belongs to Shared UI`);
  for (const key of ["source", "spec", "story", "test"]) {
    if (meta[key] && !project.exists(meta[key])) problems.push(`${where}: ${key} ${meta[key]} does not exist`);
  }
  const root = project.packageRoots[meta.package];
  if (!root) problems.push(`${where}: unknown package ${meta.package}`);
  else if (!meta.source.startsWith(root + "/")) problems.push(`${where}: ${meta.source} is outside ${meta.package}`);
  if (level === 0) {
    const entry = project.uiExports[meta.export];
    if (!entry) problems.push(`${where}: @taskmigo/ui does not export ${meta.export}`);
    else if (!meta.source.startsWith(entry.replace(/\/[^/]+$/, "/"))) {
      problems.push(`${where}: ${meta.source} is not part of the export ${meta.export}`);
    }
  }
}

function checkVariants(item, problems) {
  const names = (item.node.children ?? []).map((child) =>
    Object.fromEntries(child.name.split(", ").map((pair) => pair.split("="))),
  );
  for (const [axis, values] of Object.entries(item.meta.variants ?? {})) {
    const present = new Set(names.map((name) => name[axis]));
    const missing = values.filter((value) => !present.has(value));
    if (missing.length > 0) problems.push(`${label(item)}: no variant with ${axis}=${missing.join(", ")}`);
  }
}

function checkReferences(item, byComponent, problems) {
  for (const { node } of layers(item.node)) {
    if (node.type !== "INSTANCE") continue;
    const used = byComponent.get(node.main);
    if (!used) {
      problems.push(`${label(item)}: instance "${node.name}" has no component in the library`);
    } else if (used.level > item.level) {
      problems.push(`${label(item)}: must not depend on ${label(used)}`);
    }
  }
}

// A color that is no token drifts on its own. A component may name why its colors are computed at runtime instead,
// which then covers its instances too.
function checkBindings(item, byComponent, problems) {
  if (item.meta.derived) return;
  const walk = (node, path) => {
    if (node.type === "INSTANCE" && byComponent.get(node.main)?.meta.derived) return;
    const paints = [...node.fills, ...node.strokes].filter((paint) => paint.visible);
    if (paints.some((paint) => paint.type === "SOLID" && !paint.variable)) {
      problems.push(`${label(item)}: ${path} has a color that is bound to no variable`);
    }
    if (paints.some((paint) => paint.type !== "SOLID") || node.effects?.some((effect) => effect.visible !== false)) {
      problems.push(`${label(item)}: ${path} has a gradient, image or effect that no token covers`);
    }
    for (const child of node.children ?? []) walk(child, `${path} / ${child.name}`);
  };
  walk(item.node, item.node.name);
}

function checkUnique(items, problems) {
  for (const key of ["id", "name"]) {
    const seen = new Map();
    for (const item of items) {
      const value = key === "id" ? item.meta.id : item.node.name;
      if (!value) continue;
      if (seen.has(value)) problems.push(`Duplicate ${key} "${value}": ${label(seen.get(value))} and ${label(item)}`);
      else seen.set(value, item);
    }
  }
}

/** `project` answers what exists in the source tree: `exists(path)`, `packageRoots` and `uiExports`. */
export function checkDocument(model, project) {
  const problems = [];
  checkPages(model, problems);
  const { items, byComponent } = library(model);
  checkUnique(items, problems);
  for (const item of items) {
    const screen = item.level === groups.length - 1;
    if (screen ? item.node.type !== "FRAME" : !masterTypes.includes(item.node.type)) {
      problems.push(`${label(item)}: a top-level ${item.node.type} does not belong on this page`);
    }
    if (screen && uses(item, byComponent).size === 0) problems.push(`${label(item)}: composes no component`);
    checkOwnership(item, project, problems);
    checkVariants(item, problems);
    checkReferences(item, byComponent, problems);
    checkBindings(item, byComponent, problems);
  }
  return problems;
}
