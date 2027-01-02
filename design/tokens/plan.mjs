// What must change in the design document so that it holds the tokens of DESIGN.md. An empty plan means that the
// document is current; the synchronization then leaves the file untouched.
import { collections } from "./desired.mjs";

// The document stores numbers with 32-bit precision.
const close = (a, b) => Math.abs(a - b) < 0.001;

export function sameValue(a, b) {
  if (typeof a === "number" && typeof b === "number") return close(a, b);
  if (a?.alias || b?.alias) return a?.alias === b?.alias;
  if (typeof a === "object" && typeof b === "object" && a && b) {
    return ["r", "g", "b", "a"].every((key) => close(a[key], b[key]));
  }
  return a === b;
}

function sameVariable(current, wanted) {
  return (
    current.collection === wanted.collection &&
    current.type === wanted.type &&
    (current.description ?? "") === (wanted.description ?? "") &&
    (current.syntax ?? "") === (wanted.syntax ?? "") &&
    Object.entries(wanted.values).every(([mode, value]) => sameValue(current.values[mode], value))
  );
}

function sameStyle(current, wanted) {
  return (
    current.family === wanted.family &&
    current.style === wanted.style &&
    close(current.size, wanted.size) &&
    close(current.lineHeight, wanted.lineHeight) &&
    close(current.letterSpacing, wanted.letterSpacing)
  );
}

/** `used` holds the names of the variables and text styles that a layer binds. */
export function plan(model, wanted, used) {
  const operations = [];
  const conflicts = [];
  const managed = Object.values(collections);

  const collectionModes = new Map(model.collections.map((item) => [item.name, new Set(item.modes)]));
  for (const collection of managed) {
    const modes = collectionModes.get(collection.name);
    if (!modes || collection.modes.some((mode) => !modes.has(mode))) {
      operations.push({ op: "collection", ...collection });
    }
    const defined = new Set(collection.modes);
    for (const mode of modes ?? []) {
      if (!defined.has(mode)) {
        conflicts.push(`Collection "${collection.name}" has a mode "${mode}" that DESIGN.md does not define`);
      }
    }
  }
  const managedNames = new Set(managed.map((item) => item.name));
  for (const collection of model.collections) {
    if (!managedNames.has(collection.name)) {
      conflicts.push(`Collection "${collection.name}" competes with the tokens of DESIGN.md`);
    }
  }

  const current = new Map(model.variables.map((variable) => [variable.name, variable]));
  for (const variable of wanted.variables) {
    const existing = current.get(variable.name);
    if (existing && (existing.type !== variable.type || existing.collection !== variable.collection)) {
      conflicts.push(`Variable ${variable.name} changed its type or collection; migrate its layers by hand`);
    } else if (!existing || !sameVariable(existing, variable)) {
      operations.push({ op: "variable", ...variable });
    }
    current.delete(variable.name);
  }
  for (const name of current.keys()) {
    if (used.has(name)) conflicts.push(`DESIGN.md no longer has ${name}, which layers still use`);
    else operations.push({ op: "removeVariable", name });
  }

  const styles = new Map(model.textStyles.map((style) => [style.name, style]));
  for (const style of wanted.textStyles) {
    const name = "type/" + style.role;
    const existing = styles.get(name);
    if (!existing || !sameStyle(existing, style)) operations.push({ op: "textStyle", ...style, name });
    styles.delete(name);
  }
  for (const name of styles.keys()) {
    if (used.has(name)) conflicts.push(`DESIGN.md no longer has the text style ${name}, which layers still use`);
    else operations.push({ op: "removeTextStyle", name });
  }

  return { operations, conflicts };
}
