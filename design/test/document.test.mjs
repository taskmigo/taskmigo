// The committed document, and what the pinned OpenPencil release does to a copy of it.
import assert from "node:assert/strict";
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { after } from "node:test";

import { checkDocument } from "../model/checks.mjs";
import { diff } from "../model/diff.mjs";
import { usedNames } from "../model/tree.mjs";
import { applyOperations, openpencil, readModel } from "../openpencil.mjs";
import { documentPath, project, readText, root } from "../project.mjs";
import { desired } from "../tokens/desired.mjs";
import { plan } from "../tokens/plan.mjs";

const directory = mkdtempSync(join(tmpdir(), "design-test-"));
after(() => rmSync(directory, { recursive: true }));

const committed = join(root, documentPath);
const model = readModel(committed);
const copy = (name) => {
  const file = join(directory, name + ".fig");
  copyFileSync(committed, file);
  return file;
};
const edit = (file, code) => openpencil(["eval", file, "--stdin", "--write", "--quiet"], { input: code });
const page = (document, name) => document.pages.find((item) => item.name === name);
const named = (document, pageName, name) => page(document, pageName).children.find((item) => item.name === name);

test("the committed document follows the project rules", () => {
  assert.deepEqual(checkDocument(model, project()), []);
});

test("each group holds what issue 883 asks to be shown", () => {
  for (const [pageName, name] of [
    ["Shared UI", "Button"],
    ["Shared UI", "Input"],
    ["Shared UI", "DataTable"],
    ["Feature UI", "TicketTypeBadge"],
    ["Screens & Flows", "Tickets list, desktop light en"],
  ]) {
    assert.ok(named(model, pageName, name), `${pageName} / ${name}`);
  }
});

test("reading keeps layer ids and leaves the file alone", () => {
  const file = copy("read");
  assert.deepEqual(readModel(file), model);
  assert.deepEqual(readFileSync(file), readFileSync(committed));
});

test("synchronizing a changed token keeps every layer, and a second run has nothing to do", () => {
  const file = copy("sync");
  // The ghost button hovers with a translucent foreground, so that paint shows what a changed variable does to it.
  const changed = readText("DESIGN.md")
    .replace('primary: "#4F46E5"', 'primary: "#000000"')
    .replace(/^( +foreground: )"#[0-9A-F]{6}"/m, '$1"#000000"');
  const cssNames = Object.fromEntries(
    model.variables
      .filter((item) => item.syntax)
      .map((item) => [item.name.slice("color/".length), item.syntax.slice(4, -1)]),
  );
  const notes = Object.fromEntries(
    model.variables
      .filter((item) => item.description)
      .map((item) => [item.name.slice("color/".length), item.description]),
  );
  const wanted = desired(changed, cssNames, notes);
  const { operations } = plan(model, wanted, usedNames(model));
  assert.deepEqual(operations.map((item) => item.name).sort(), ["color/foreground", "color/primary"]);
  applyOperations(file, operations);
  const after = readModel(file);
  assert.deepEqual(plan(after, wanted, usedNames(after)).operations, []);
  // Bound paints follow the variable; nothing else about a layer changes.
  const layers = (document) => JSON.stringify(document.pages, (key, value) => (key === "color" ? undefined : value));
  assert.equal(layers(after), layers(model));
});

// A property that is bound to a variable follows the variable, so these edit an unbound one.
const dataRow = 'const row = figma.root.findAll((n) => n.type === "COMPONENT" && n.name === "DataTableRow")[0];';
const weights = (document) => {
  const found = [];
  const walk = (node) => {
    if (node.type === "INSTANCE" && node.name === "DataTableRow") found.push(node.strokeWeight);
    node.children?.forEach(walk);
  };
  document.pages.forEach(walk);
  return found;
};

test("synchronization creates, updates and removes a text style", () => {
  const file = copy("styles");
  const style = { family: "Inter", style: "Medium", size: 18, lineHeight: 24, letterSpacing: 0 };
  applyOperations(file, [{ op: "textStyle", name: "type/extra", ...style }]);
  assert.equal(readModel(file).textStyles.find((item) => item.name === "type/extra")?.size, 18);
  applyOperations(file, [{ op: "textStyle", name: "type/extra", ...style, size: 20 }]);
  assert.equal(readModel(file).textStyles.find((item) => item.name === "type/extra")?.size, 20);
  applyOperations(file, [{ op: "removeTextStyle", name: "type/extra" }]);
  assert.deepEqual(readModel(file).textStyles, model.textStyles);
});

test("a shared master change reaches its instances", () => {
  const file = copy("shared");
  edit(file, `${dataRow} row.strokeWeight = 3; return 1;`);
  const changed = weights(readModel(file));
  assert.ok(changed.length > 0);
  assert.deepEqual(
    changed,
    weights(model).map(() => 3),
  );
});

test("a feature change leaves the shared masters alone", () => {
  const file = copy("feature");
  edit(
    file,
    'const empty = figma.root.findAll((n) => n.type === "COMPONENT" && n.name === "State=no-tickets")[0]; empty.strokeWeight = 3; return 1;',
  );
  const after = readModel(file);
  assert.notDeepEqual(page(after, "Feature UI"), page(model, "Feature UI"));
  assert.deepEqual(page(after, "Shared UI"), page(model, "Shared UI"));
});

test("an unbound color seeded into the document is found", () => {
  const file = copy("seeded");
  edit(
    file,
    'const row = figma.root.findAll((n) => n.type === "COMPONENT" && n.name === "DataTableRow")[0]; row.fills = [{ type: "SOLID", color: { r: 1, g: 0, b: 0 } }]; return 1;',
  );
  assert.match(checkDocument(readModel(file), project()).join("\n"), /DataTableRow.*bound to no variable/);
});

// The diff is the evidence for a binary file, so a change of appearance must appear in it.
test("the diff sees an effect, a text alignment and one stroke side", () => {
  for (const code of [
    `${dataRow} row.effects = [{ type: "DROP_SHADOW", color: { r: 0, g: 0, b: 0, a: 0.5 }, offset: { x: 0, y: 2 }, radius: 4, visible: true, blendMode: "NORMAL" }]; return 1;`,
    `${dataRow} row.findAll((n) => n.type === "TEXT")[0].textAlignHorizontal = "RIGHT"; return 1;`,
    `${dataRow} row.strokeBottomWeight = 4; return 1;`,
  ]) {
    const file = copy("appearance");
    edit(file, code);
    assert.ok(diff(model, readModel(file)).items.changed.includes("ui/data-table-row"), code);
  }
});
