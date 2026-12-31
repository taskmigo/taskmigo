// Collects the protected parts of the user interface that the source declares, so that the server knows their names.
// Usage: node scripts/ui-resources.mjs [--check [--base <git ref>]]
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { parseSync } from "oxc-parser";

const PART = "[a-z0-9]+(?:-[a-z0-9]+)*";
const ID = new RegExp(`^${PART}(?:\\.${PART})+$`, "u");
const CONTEXTS = ["instance", "organization", "project", "work"];
const DEFINITIONS = { defineUIResource: "resources", defineUIResourceFamily: "families" };

const byName = (map) => [...map.values()].toSorted((first, second) => (first.id < second.id ? -1 : 1));
const namesOf = (manifest) => [...manifest.resources, ...manifest.families].map((each) => each.id);

/** Reads every declaration of the files and returns the manifest that they make. */
export function collect(files, retired, baseRetired = []) {
  const listed = new Set(retired);
  const lost = baseRetired.filter((id) => !listed.has(id));
  if (lost.length > 0) throw new Error(`retired names may never be removed from the list: ${lost.join(", ")}`);

  const declared = { resources: new Map(), families: new Map() };
  for (const file of files) {
    const parsed = parseSync(file.path, file.source);
    if (parsed.errors.length > 0) throw new Error(`${file.path}: ${parsed.errors[0].message}`);

    visit(parsed.program, (node) => {
      const found = declaration(node);
      if (!found) return;
      const where = `${file.path}:${file.source.slice(0, node.start).split("\n").length}`;
      add(declared[found.kind], resource(found.values, where), retired, where);
    });
  }

  const content = { resources: byName(declared.resources), families: byName(declared.families) };

  return { version: createHash("sha256").update(JSON.stringify(content)).digest("hex"), ...content };
}

/**
 * Returns the earlier names of an earlier manifest that a part no longer replaces, also under its own next name. A Deny of
 * such a name would silently stop counting.
 */
export function forgotten(before, after) {
  const now = [...after.resources, ...after.families];

  const lost = [...before.resources, ...before.families].flatMap(({ id, replaces }) => {
    const same = now.filter((each) => each.id === id);
    const successors = same.length > 0 ? same : now.filter((each) => each.replaces.includes(id));

    return successors.flatMap((successor) => replaces.filter((old) => !successor.replaces.includes(old)));
  });

  return [...new Set(lost)];
}

/** Returns the names of an earlier manifest that are gone and were not retired. */
export function unretired(before, after, retired) {
  const kept = new Set([...namesOf(after), ...retired]);

  return namesOf(before).filter((id) => !kept.has(id));
}

function visit(node, found) {
  if (Array.isArray(node)) {
    for (const each of node) visit(each, found);

    return;
  }
  if (node === null || typeof node !== "object") return;
  if (typeof node.type === "string") found(node);
  for (const child of Object.values(node)) visit(child, found);
}

/** Returns what an `<UIResource>` element or a definition call declares, or undefined for any other node. */
function declaration(node) {
  if (node.type === "JSXOpeningElement" && node.name.name === "UIResource") {
    const values = {};
    for (const attribute of node.attributes) {
      if (attribute.type === "JSXSpreadAttribute") values.spread = true;
      else values[attribute.name.name] = literal(attribute.value);
    }

    return { kind: "resources", values };
  }
  if (node.type === "CallExpression" && Object.hasOwn(DEFINITIONS, node.callee.name ?? "")) {
    const [argument] = node.arguments;
    const values = {};
    for (const property of argument?.properties ?? []) {
      if (property.type === "Property") values[property.key.name ?? property.key.value] = literal(property.value);
      else values.spread = true;
    }

    return { kind: DEFINITIONS[node.callee.name], values };
  }

  return;
}

/** Returns the value of a text or of a list of texts that is written in place, or null for anything computed. */
function literal(node) {
  if (node?.type === "JSXExpressionContainer") return literal(node.expression);
  if (node?.type === "Literal" && typeof node.value === "string") return node.value;
  if (node?.type === "ArrayExpression") {
    const values = node.elements.map(literal);

    return values.every((value) => typeof value === "string") ? values : undefined;
  }

  return;
}

function resource(values, where) {
  if (values.spread) throw new Error(`${where}: a declaration must write its id, label and context as literals`);
  for (const name of ["id", "label", "context"]) {
    if (typeof values[name] !== "string") throw new TypeError(`${where}: ${name} must be a literal text`);
  }
  if (values.id.length > 255 || !ID.test(values.id)) {
    throw new Error(`${where}: ${values.id} is not two or more lower-case names joined by dots`);
  }
  if (!CONTEXTS.includes(values.context)) throw new Error(`${where}: context must be ${CONTEXTS.join(" or ")}`);
  const replaces = "replaces" in values ? values.replaces : [];
  if (!Array.isArray(replaces)) throw new TypeError(`${where}: replaces must be a literal list of names`);

  return { id: values.id, label: values.label, context: values.context, replaces };
}

function add(map, found, retired, where) {
  const gone = new Set(retired);
  if (gone.has(found.id)) throw new Error(`${where}: ${found.id} is retired and may not be used again`);
  // A misspelled old name would leave its Denies without effect, so every replaced name is one that was retired.
  const unknown = found.replaces.filter((old) => !ID.test(old) || !gone.has(old));
  if (unknown.length > 0) {
    throw new Error(`${where}: ${found.id} replaces names that are not retired names: ${unknown.join(", ")}`);
  }
  const earlier = map.get(found.id);
  if (earlier && JSON.stringify(earlier) !== JSON.stringify(found)) {
    throw new Error(`${where}: ${found.id} is declared differently elsewhere`);
  }
  map.set(found.id, found);
}

const CLIENT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SOURCES = path.join(CLIENT, "hosts/web/src");
const RETIRED = path.join(CLIENT, "hosts/web/ui-resources-retired.json");
const TYPES = path.join(SOURCES, "internal/shared/ui-access/ui-resources.generated.ts");
const MANIFEST = path.join(CLIENT, "../server/apps/web/src/main/resources/ui/ui-resources.json");

function sources() {
  return readdirSync(SOURCES, { recursive: true, encoding: "utf8" })
    .filter((path) => /\.tsx?$/u.test(path) && !/\.(?:test|stories)\.tsx?$/u.test(path))
    .toSorted()
    .map((file) => ({
      path: path.relative(CLIENT, path.join(SOURCES, file)),
      source: readFileSync(path.join(SOURCES, file), "utf8"),
    }));
}

function union(list) {
  return list.length === 0 ? "never" : list.map((each) => `\n  | "${each.id}"`).join("");
}

function types(manifest) {
  return `// Generated by scripts/ui-resources.mjs from the declarations in the source. Do not edit.
export type UIResourceId =${manifest.resources.length === 0 ? " " : ""}${union(manifest.resources)};

export type UIResourceFamilyId =${manifest.families.length === 0 ? " " : ""}${union(manifest.families)};

export const UI_MANIFEST_VERSION = "${manifest.version}";
`;
}

/** Reads a file of the repository as it was at a git ref, or undefined when it did not exist there. */
function atReference(reference, file) {
  const name = path.relative(path.join(CLIENT, ".."), file);
  try {
    return JSON.parse(execFileSync("git", ["show", `${reference}:${name}`], { cwd: CLIENT, stdio: "pipe" }).toString());
  } catch (error) {
    if (/does not exist|exists on disk, but not in/u.test(String(error.stderr))) return;
    throw error;
  }
}

function main(argv) {
  const check = argv.includes("--check");
  const base = argv.includes("--base") ? argv[argv.indexOf("--base") + 1] : undefined;
  const retired = JSON.parse(readFileSync(RETIRED, "utf8"));
  const manifest = collect(sources(), retired, (base && atReference(base, RETIRED)) || []);

  const before = base ? atReference(base, MANIFEST) : undefined;
  const gone = before ? unretired(before, manifest, retired) : [];
  if (gone.length > 0) throw new Error(`removed names must be added to ${path.relative(CLIENT, RETIRED)}: ${gone}`);
  const lost = before ? forgotten(before, manifest) : [];
  if (lost.length > 0) throw new Error(`a part must keep replacing its earlier names: ${lost.join(", ")}`);

  const outputs = [[TYPES, types(manifest)]];
  // The image of the client is built without the server, which has its own copy of the manifest.
  if (existsSync(path.join(CLIENT, "../server")))
    outputs.push([MANIFEST, `${JSON.stringify(manifest, undefined, 2)}\n`]);

  for (const [file, content] of outputs) {
    if (!check) {
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, content);
    } else if (!existsSync(file) || readFileSync(file, "utf8") !== content) {
      throw new Error(`${path.relative(CLIENT, file)} is out of date; run pnpm ui-resources in client/`);
    }
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
