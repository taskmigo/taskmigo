// Semantic differences between two revisions of the design document, and who they reach.
import { sameValue } from "../tokens/plan.mjs";
import { label, library, uses } from "./library.mjs";
import { layers } from "./tree.mjs";

// What a top-level item looks like, without layer ids and without where it sits on its page.
function signature(item, byComponent) {
  const plain = (node, root) => {
    const { id: _id, x, y, main, children, ...rest } = node;
    return {
      ...rest,
      ...(root ? {} : { x, y }),
      ...(main ? { main: byComponent.get(main)?.meta.id ?? main } : {}),
      children: children?.map((child) => plain(child, false)),
    };
  };
  return JSON.stringify(plain(item.node, true));
}

function compare(before, after, same) {
  return {
    added: [...after.keys()].filter((key) => !before.has(key)),
    removed: [...before.keys()].filter((key) => !after.has(key)),
    changed: [...after.keys()].filter((key) => before.has(key) && !same(before.get(key), after.get(key))),
  };
}

const index = (model) => {
  const { items, byComponent } = library(model);
  return {
    items: new Map(items.map((item) => [item.meta.id ?? label(item), item])),
    byComponent,
  };
};

const binds = (item, names) =>
  [item.node, ...[...layers(item.node)].map((layer) => layer.node)].some(
    (node) =>
      [...node.fills, ...node.strokes].some((paint) => names.has(paint.variable)) ||
      Object.values(node.bound).some((name) => names.has(name)) ||
      names.has(node.textStyle),
  );

export function diff(baseModel, headModel) {
  const values = (model) =>
    new Map([
      ...model.variables.map((variable) => [variable.name, variable.values]),
      ...model.textStyles.map(({ name, ...style }) => [name, style]),
    ]);
  const sameToken = (a, b) =>
    Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((key) => sameValue(a[key], b[key]));
  const tokens = compare(values(baseModel), values(headModel), sameToken);

  const base = index(baseModel);
  const head = index(headModel);
  const items = compare(
    base.items,
    head.items,
    (a, b) => signature(a, base.byComponent) === signature(b, head.byComponent),
  );

  // An item is affected when it changed, binds a changed token or places an affected item.
  const names = new Set(tokens.changed);
  const affected = new Set([...items.added, ...items.changed].map((key) => head.items.get(key)));
  for (const item of head.items.values()) if (binds(item, names)) affected.add(item);
  for (let size = 0; size !== affected.size;) {
    size = affected.size;
    for (const item of head.items.values()) {
      if ([...uses(item, head.byComponent)].some((used) => affected.has(used))) affected.add(item);
    }
  }

  return {
    tokens,
    items,
    affected: [...affected].map((item) => ({
      id: item.meta.id,
      name: label(item),
      nodeId: item.node.id,
      source: item.meta.source,
    })),
  };
}
