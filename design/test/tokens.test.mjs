// DESIGN.md to variables, and the validation of the existing CSS.
import assert from "node:assert/strict";
import test from "node:test";

import { readJson, readText } from "../project.mjs";
import { checkCss } from "../tokens/css.mjs";
import { desired } from "../tokens/desired.mjs";
import { plan } from "../tokens/plan.mjs";

const markdown = readText("DESIGN.md");
const mapping = readJson("design/tokens/css-mapping.json");
const css = readText(mapping.theme);

// A document that holds exactly what DESIGN.md asks for.
function currentModel() {
  const wanted = desired(markdown);
  const collections = [...new Set(wanted.variables.map((variable) => variable.collection))];
  return {
    collections: collections.map((name) => ({ name, modes: name === "Color" ? ["light", "dark"] : ["default"] })),
    variables: structuredClone(wanted.variables),
    textStyles: wanted.textStyles.map((style) => ({ ...style, name: "type/" + style.role })),
  };
}

test("a current document needs no operation", () => {
  assert.deepEqual(plan(currentModel(), desired(markdown), new Set()), { operations: [], conflicts: [] });
});

test("a changed token is one operation on the same variable", () => {
  const changed = markdown.replace('primary: "#4F46E5"', 'primary: "#000000"');
  const { operations, conflicts } = plan(currentModel(), desired(changed), new Set());
  assert.deepEqual(conflicts, []);
  assert.deepEqual(
    operations.map(({ op, name }) => [op, name]),
    [["variable", "color/primary"]],
  );
});

test("a token that layers still use cannot disappear", () => {
  const model = currentModel();
  model.variables.push({ name: "color/gone", collection: "Color", type: "COLOR", values: {} });
  assert.match(plan(model, desired(markdown), new Set(["color/gone"])).conflicts.join(), /color\/gone/);
  assert.deepEqual(plan(model, desired(markdown), new Set()).operations, [
    { op: "removeVariable", name: "color/gone" },
  ]);
});

test("a mode that DESIGN.md does not define is a conflict", () => {
  const model = currentModel();
  model.collections[0].modes.push("contrast");
  assert.match(plan(model, desired(markdown), new Set()).conflicts.join(), /mode "contrast"/);
});

test("the stylesheet agrees with DESIGN.md apart from the recorded differences", () => {
  assert.deepEqual(checkCss(markdown, css, mapping), []);
});

test("a new difference between the stylesheet and DESIGN.md fails", () => {
  const drifted = css.replace("--primary: #4f46e5;", "--primary: #000000;");
  assert.match(checkCss(markdown, drifted, mapping).join(), /colors\.light\.primary/);
});
