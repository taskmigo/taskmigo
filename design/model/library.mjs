// The three design groups and the masters in them.
import { layers } from "./tree.mjs";

// In dependency order: a group uses its own components and those of the groups before it.
export const groups = [
  { page: "Shared UI", keys: ["id", "package", "export", "source", "classification"] },
  { page: "Feature UI", keys: ["id", "package", "source", "classification"] },
  { page: "Screens & Flows", keys: ["id", "package", "source", "route"] },
];

const masterTypes = ["COMPONENT", "COMPONENT_SET"];

/** Every top-level item with its group, and the item that each component id belongs to. */
export function library(model) {
  const items = [];
  const byComponent = new Map();
  const pages = new Map(model.pages.map((page) => [page.name, page]));
  for (const [level, group] of groups.entries()) {
    const page = pages.get(group.page);
    for (const node of page?.children ?? []) {
      const item = { node, level, page: group.page, meta: node.meta ?? {} };
      items.push(item);
      if (!masterTypes.includes(node.type)) continue;
      byComponent.set(node.id, item);
      for (const { node: child } of layers(node)) {
        if (child.type === "COMPONENT") byComponent.set(child.id, item);
      }
    }
  }
  return { items, byComponent };
}

/** The top-level items that an item places as instances. */
export function uses(item, byComponent) {
  const found = new Set();
  for (const { node } of layers(item.node)) {
    if (node.type === "INSTANCE" && byComponent.has(node.main)) found.add(byComponent.get(node.main));
  }
  return found;
}

export const label = (item) => `${item.page} / ${item.node.name}`;
