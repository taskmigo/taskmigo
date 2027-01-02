// DESIGN.md frontmatter, as the variables and text styles that the design document must hold.
// The flow is one way: nothing here writes DESIGN.md.
import { parse as parseYaml } from "yaml";

export const collections = {
  color: { name: "Color", modes: ["light", "dark"] },
  size: { name: "Size", modes: ["default"] },
  type: { name: "Type", modes: ["default"] },
  motion: { name: "Motion", modes: ["default"] },
  component: { name: "Component", modes: ["default"] },
};

const rootFontSize = 16;

// CSS generic families name whatever the system has, so no text style can be drawn with them. Their variables remain.
const genericFamilies = new Set(["monospace", "sans-serif", "system-ui", "ui-monospace"]);

const weights = { 400: "Regular", 500: "Medium", 600: "Semi Bold", 700: "Bold" };

export function frontmatter(markdown) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(markdown);
  if (!match) throw new Error("DESIGN.md has no frontmatter");
  return parseYaml(match[1]);
}

export function color(hex) {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex ?? "");
  if (!match) throw new Error("Unsupported color " + hex);
  const [r, g, b] = match.slice(1).map((part) => parseInt(part, 16) / 255);
  return { r, g, b, a: 1 };
}

function length(value, unit) {
  const match = /^(-?[\d.]+)(px|rem|em|ms)?$/.exec(String(value));
  if (!match) throw new Error("Unsupported length " + value);
  const amount = Number(match[1]);
  if (match[2] === "rem") return amount * rootFontSize;
  if (match[2] === "em") return amount * unit;
  return amount;
}

const round = (value) => Math.round(value * 1000) / 1000;

function textRole(role, spec) {
  const size = length(spec.fontSize);
  const style = weights[spec.fontWeight];
  if (!style) throw new Error(`typography.${role}: unsupported weight ${spec.fontWeight}`);
  return {
    role,
    family: spec.fontFamily.split(",")[0].trim(),
    size,
    weight: spec.fontWeight,
    style,
    lineHeight: round(size * spec.lineHeight),
    letterSpacing: round(length(spec.letterSpacing ?? 0, size)),
  };
}

// "{colors.light.primary}" names the variable that the reference stands for.
function reference(value, where) {
  const path = /^\{(.+)\}$/.exec(value)?.[1]?.split(".");
  if (path?.[0] === "colors" && path.length === 3) return { name: "color/" + path[2], theme: path[1] };
  if (path?.[0] === "spacing") return { name: "spacing/" + path[1] };
  if (path?.[0] === "rounded") return { name: "radius/" + path[1] };
  throw new Error(`${where}: unsupported reference ${value}`);
}

const componentProperties = {
  backgroundColor: "background",
  textColor: "text",
  rounded: "radius",
  height: "height",
  width: "width",
  padding: "padding",
};

// A "-dark" component repeats its light one in the other theme. The color modes already cover that, so it must not
// name different roles.
function componentVariables(components, variables) {
  const aliases = new Map();
  for (const [key, spec] of Object.entries(components)) {
    const base = key.replace(/-dark(?=-hover$|$)/, "");
    for (const [property, value] of Object.entries(spec)) {
      if (property === "typography") continue;
      const short = componentProperties[property];
      if (!short) throw new Error(`components.${key}: unsupported property ${property}`);
      const target = reference(value, "components." + key);
      if (!variables.has(target.name)) throw new Error(`components.${key}: unknown token ${value}`);
      const name = `component/${base}/${short}`;
      if (aliases.has(name) && aliases.get(name) !== target.name) {
        throw new Error(`components.${key}: ${property} differs between the themes`);
      }
      aliases.set(name, target.name);
    }
  }
  return aliases;
}

/** `cssNames` maps a color role to the custom property that carries it at runtime. */
export function desired(markdown, cssNames = {}, derived = {}) {
  const tokens = frontmatter(markdown);
  const variables = new Map();
  const add = (collection, name, type, values, extra = {}) =>
    variables.set(name, { collection: collections[collection].name, name, type, values, ...extra });

  const light = tokens.colors.light;
  const dark = tokens.colors.dark;
  for (const role of Object.keys({ ...light, ...dark })) {
    if (!(role in light) || !(role in dark)) throw new Error(`colors: ${role} needs a light and a dark value`);
    add(
      "color",
      "color/" + role,
      "COLOR",
      { light: color(light[role]), dark: color(dark[role]) },
      {
        description: derived[role] ?? "",
        syntax: cssNames[role] ? `var(${cssNames[role]})` : "",
      },
    );
  }
  for (const [key, value] of Object.entries(tokens.spacing)) {
    add("size", "spacing/" + key, "FLOAT", { default: length(value) });
  }
  for (const [key, value] of Object.entries(tokens.rounded)) {
    add("size", "radius/" + key, "FLOAT", { default: length(value) });
  }

  const roles = Object.entries(tokens.typography).map(([role, spec]) => textRole(role, spec));
  const textStyles = roles.filter((style) => !genericFamilies.has(style.family));
  for (const style of roles) {
    const prefix = `type/${style.role}/`;
    add("type", prefix + "family", "STRING", { default: style.family });
    add("type", prefix + "size", "FLOAT", { default: style.size });
    add("type", prefix + "weight", "FLOAT", { default: style.weight });
    add("type", prefix + "line-height", "FLOAT", { default: style.lineHeight });
    add("type", prefix + "letter-spacing", "FLOAT", { default: style.letterSpacing });
  }

  for (const [key, spec] of Object.entries(tokens.motion)) {
    add("motion", `motion/${key}/duration`, "FLOAT", { default: length(spec.duration) });
    add("motion", `motion/${key}/timing`, "STRING", { default: spec.timingFunction });
  }

  for (const [name, target] of componentVariables(tokens.components, variables)) {
    add("component", name, variables.get(target).type, { default: { alias: target } });
  }

  return { variables: [...variables.values()], textStyles };
}
