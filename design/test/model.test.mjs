// The project rules and the semantic diff, on the plain model of a document.
import assert from "node:assert/strict";
import test from "node:test";

import { checkDocument } from "../model/checks.mjs";
import { diff } from "../model/diff.mjs";

const project = {
  exists: (path) => !path.includes("missing"),
  packageRoots: { "@taskmigo/ui": "ui", "@taskmigo/web": "web" },
  uiExports: { "./Button": "ui/button/index.ts" },
};

const layer = (type, id, name, extra = {}) => ({ type, id, name, fills: [], strokes: [], bound: {}, ...extra });
const shared = (extra = {}) =>
  layer("COMPONENT", "1", "Button", {
    meta: {
      id: "ui/button",
      package: "@taskmigo/ui",
      export: "./Button",
      source: "ui/button/Button.tsx",
      classification: "primitive",
    },
    ...extra,
  });
const feature = (extra = {}) =>
  layer("COMPONENT", "2", "Row", {
    meta: { id: "web/row", package: "@taskmigo/web", source: "web/Row.tsx", classification: "feature-local" },
    children: [layer("INSTANCE", "3", "Action", { main: "1" })],
    ...extra,
  });
const screen = (extra = {}) =>
  layer("FRAME", "4", "List", {
    meta: { id: "screen/list", package: "@taskmigo/web", source: "web/page.tsx", route: "/list" },
    children: [layer("INSTANCE", "5", "Row", { main: "2" })],
    ...extra,
  });
const model = ({
  sharedItems = [shared()],
  featureItems = [feature()],
  screens = [screen()],
  variables = [],
} = {}) => ({
  collections: [],
  textStyles: [],
  variables,
  pages: [
    { name: "Shared UI", children: sharedItems },
    { name: "Feature UI", children: featureItems },
    { name: "Screens & Flows", children: screens },
  ],
});
const problems = (parts) => checkDocument(model(parts), project).join("\n");

test("a library that follows the rules has no finding", () => {
  assert.equal(problems(), "");
});

test("each broken rule is reported", () => {
  const raw = { type: "SOLID", visible: true, variable: null };
  assert.match(problems({ sharedItems: [shared({ fills: [raw] })] }), /bound to no variable/);
  assert.match(
    problems({ sharedItems: [shared({ children: [layer("INSTANCE", "9", "Up", { main: "2" })] })] }),
    /must not depend on Feature UI \/ Row/,
  );
  assert.match(
    problems({ featureItems: [feature({ children: [layer("INSTANCE", "9", "Gone", { main: "404" })] })] }),
    /no component in the library/,
  );
  assert.match(
    problems({ sharedItems: [shared({ effects: [{ type: "DROP_SHADOW" }] })] }),
    /gradient, image or effect/,
  );
  assert.match(
    problems({ sharedItems: [shared({ fills: [{ type: "GRADIENT_LINEAR", visible: true }] })] }),
    /gradient, image or effect/,
  );
  assert.match(problems({ sharedItems: [shared(), { ...shared(), id: "8" }] }), /Duplicate id "ui\/button"/);
  assert.match(
    problems({ featureItems: [feature({ meta: { ...feature().meta, source: "web/missing.tsx" } })] }),
    /does not exist/,
  );
  assert.match(
    problems({ featureItems: [feature({ meta: { ...feature().meta, package: "@taskmigo/ui" } })] }),
    /belongs to Shared UI/,
  );
  assert.match(
    problems({ sharedItems: [shared({ meta: { ...shared().meta, export: "./Nope" } })] }),
    /does not export/,
  );
  assert.match(problems({ screens: [screen({ children: [] })] }), /composes no component/);
});

test("the diff follows a changed token and a changed master to the designs that use them", () => {
  const color = (value) => [{ name: "color/primary", values: { light: value } }];
  const bound = shared({ fills: [{ type: "SOLID", visible: true, variable: "color/primary" }] });
  const before = model({ sharedItems: [bound], variables: color({ r: 0, g: 0, b: 0, a: 1 }) });
  const token = diff(before, model({ sharedItems: [bound], variables: color({ r: 1, g: 0, b: 0, a: 1 }) }));
  assert.deepEqual(token.tokens.changed, ["color/primary"]);
  assert.deepEqual(token.items.changed, []);
  assert.deepEqual(token.affected.map((item) => item.id).sort(), ["screen/list", "ui/button", "web/row"]);

  const master = diff(model(), model({ featureItems: [feature({ opacity: 0.5 })] }));
  assert.deepEqual(master.items.changed, ["web/row"]);
  assert.deepEqual(master.affected.map((item) => item.id).sort(), ["screen/list", "web/row"]);
});

test("moving a design on its page is not a change", () => {
  assert.deepEqual(diff(model(), model({ screens: [screen({ x: 40, y: 10 })] })).affected, []);
});
