// Validates the existing CSS declarations against DESIGN.md. It never writes CSS: css-mapping.json names the
// declaration of each token, and records the differences that wait for a maintainer's decision.
import { formatHex, interpolate, parse as parseColor } from "culori";
import postcss from "postcss";
import { frontmatter } from "./desired.mjs";

/** The custom properties of the light and dark themes, and the Tailwind theme namespace. */
export function themeDeclarations(css) {
  const light = {};
  const dark = {};
  const theme = {};
  for (const node of postcss.parse(css).nodes) {
    if (node.type === "atrule" && node.name === "theme") {
      node.walkDecls((declaration) => (theme[declaration.prop] = declaration.value));
    } else if (node.type === "rule" && node.selector === ":root") {
      for (const child of node.nodes) {
        if (child.type === "decl") light[child.prop] = child.value;
        if (child.type === "atrule" && child.name === "variant" && child.params === "dark") {
          child.walkDecls((declaration) => (dark[declaration.prop] = declaration.value));
        }
      }
    }
  }
  return { light, dark: { ...light, ...dark }, theme };
}

function resolve(value, declarations) {
  let text = value;
  for (let depth = 0; depth < 8; depth++) {
    const next = text?.replace(/var\((--[\w-]+)\)/g, (match, name) => declarations[name] ?? match);
    if (next === text) break;
    text = next;
  }
  return text;
}

// "calc(0.5rem - 4px)" and plain lengths, in pixels.
function pixels(value) {
  const terms = /^calc\((.+)\)$/.exec(value)?.[1] ?? value;
  const match = /^([\d.]+)(px|rem)(?:\s*([+-])\s*([\d.]+)(px|rem))?$/.exec(terms);
  if (!match) return undefined;
  const size = (amount, unit) => Number(amount) * (unit === "rem" ? 16 : 1);
  const first = size(match[1], match[2]);
  if (!match[3]) return first;
  return first + (match[3] === "-" ? -1 : 1) * size(match[4], match[5]);
}

// The runtime derives this color, so DESIGN.md holds only a reference swatch of it.
function checkDerived(problems, theme, name, rule, declarations, colors) {
  const formula = `color-mix(in oklab, var(${rule.of}), var(${rule.with}) ${rule.amount * 100}%)`;
  if (declarations[name] !== formula) problems.push(`${theme} ${name} must stay "${formula}"`);
  const mix = interpolate([parseColor(colors[rule.ofToken]), parseColor(colors[rule.withToken])], "oklab");
  const swatch = formatHex(mix(rule.amount));
  const expected = parseColor(colors[rule.token]);
  const actual = parseColor(swatch);
  if (["r", "g", "b"].some((channel) => Math.abs(actual[channel] - expected[channel]) > 2 / 255)) {
    problems.push(`colors.${theme}.${rule.token} is ${colors[rule.token]}, but the formula gives ${swatch}`);
  }
}

export function checkCss(markdown, css, mapping) {
  const tokens = frontmatter(markdown);
  const declarations = themeDeclarations(css);
  const problems = [];
  const pending = new Map(mapping.pending.map((item) => [item.token, item]));

  const compare = (token, design, actual) => {
    const known = pending.get(token);
    pending.delete(token);
    if (actual === undefined) {
      problems.push(`${token}: the mapped CSS declaration is missing`);
    } else if (String(design).toLowerCase() === String(actual).toLowerCase()) {
      if (known) problems.push(`${token}: now agrees with CSS; remove its entry from "pending"`);
    } else if (!known) {
      problems.push(`${token}: DESIGN.md has ${design}, CSS has ${actual}`);
    } else if (known.design !== design || known.css !== actual) {
      problems.push(`${token}: the recorded difference changed to ${design} in DESIGN.md and ${actual} in CSS`);
    }
  };

  for (const theme of ["light", "dark"]) {
    for (const [role, design] of Object.entries(tokens.colors[theme])) {
      if (!(role in mapping.colors) && !mapping.derived[role]) {
        problems.push(`colors.${role} has no entry in css-mapping.json`);
        continue;
      }
      if (mapping.derived[role]) {
        const rule = { ...mapping.derived[role], token: role };
        checkDerived(problems, theme, rule.property, rule, declarations[theme], tokens.colors[theme]);
        continue;
      }
      const property = mapping.colors[role];
      if (property === null) continue;
      compare(`colors.${theme}.${role}`, design, resolve(declarations[theme][property], declarations[theme]));
    }
  }

  for (const [key, design] of Object.entries(tokens.rounded)) {
    const property = mapping.rounded[key];
    if (property === undefined) problems.push(`rounded.${key} has no entry in css-mapping.json`);
    if (!property) continue;
    const value = resolve(declarations.theme[property], declarations.light);
    const actual = value === undefined ? undefined : pixels(value) + "px";
    compare(`rounded.${key}`, design, actual);
  }

  for (const token of pending.keys()) problems.push(`${token}: "pending" names no mapped token`);
  return problems;
}
