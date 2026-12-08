import { readFileSync } from "node:fs";

import { chromium, firefox, webkit } from "@playwright/test";
import sharp from "sharp";

const theme = readFileSync(new URL("../../client/packages/ui/src/theme.css", import.meta.url), "utf8");
const appearance = readFileSync(
  new URL("../../client/packages/ui/src/colors/adaptive-color.css", import.meta.url),
  "utf8",
);

const appearanceModel = readFileSync(
  new URL("../../client/packages/ui/src/colors/appearance-color.ts", import.meta.url),
  "utf8",
);
const palette = readFileSync(
  new URL("../../client/packages/ui/src/colors/color-picker-model.ts", import.meta.url),
  "utf8",
);
const defaultColor = appearanceModel.match(/DEFAULT_APPEARANCE_COLOR\s*=\s*"(oklch\([\d. ]+\))"/)?.[1];
if (!defaultColor) {
  throw new Error("Missing default appearance color");
}
const presets = [
  ...palette.matchAll(
    /label: "([^"]+)", color: (?:"(oklch\([\d. ]+\))"|DEFAULT_APPEARANCE_COLOR), checkColor: "(white|black)"/g,
  ),
].map(([, label, color, checkColor]) => ({ label, color: color ?? defaultColor, checkColor }));
if (presets.length !== 16 || new Set(presets.map((preset) => preset.color)).size !== 16) {
  throw new Error("Expected all 16 distinct preset colors with explicit check ink");
}

const declarations = theme
  .split('[data-color-preview="light"]')[0]
  .split("\n")
  .map((line) => line.trim());
const tokens = ["background", "card", "muted", "secondary", "popover", "accent"];
const surfaces = tokens.flatMap((token) => {
  const values = declarations
    .filter((line) => line.startsWith(`--${token}: `))
    .map((line) => line.slice(token.length + 4, -1))
    .map((value) => {
      if (!value.startsWith("var(")) {
        return value;
      }
      const name = value.slice(4, -1);
      const declaration = declarations.find((line) => line.startsWith(name + ": "));
      if (!declaration) {
        throw new Error("Unknown theme token " + name);
      }
      return declaration.slice(name.length + 2, -1);
    });
  if (values.length !== 2) {
    throw new Error(`Expected light and dark values for --${token}`);
  }
  return [
    { scheme: "light", token, value: values[0] },
    { scheme: "dark", token, value: values[1] },
  ];
});

const colors = [];
for (let lightness = 0; lightness <= 10; lightness++) {
  for (const chroma of [0, 0.05, 0.1, 0.15, 0.2, 0.3, 0.4]) {
    for (let hue = 0; hue < 360; hue += 15) {
      colors.push(`oklch(${lightness / 10} ${chroma} ${hue})`);
    }
  }
}
colors.push("oklch(0.55 0 0)", "oklch(0.637 0.237 25.331)", "oklch(0.623 0.214 259.815)", "oklch(1 0.4 359.999999)");

const columns = 48;
const width = 40;
const height = 12;
const markup = colors
  .map(
    (color) =>
      `<div class="sample adaptive-color" style="--appearance-color:${color}"><span></span><span class="ink"></span><span class="edge"></span><span class="surface"></span></div>`,
  )
  .join("");
const fixture = `
<style>
${appearance}
* { box-sizing: border-box; }
body { margin: 0; background: var(--background); }
#grid { display: grid; grid-template-columns: repeat(${columns}, ${width}px); }
.sample { width: ${width}px; height: ${height}px; display: flex; }
.sample > span { display: block; width: 10px; height: 12px; }
.ink { background-color: currentColor; }
.edge { border: 5px solid; border-color: inherit; }
.surface { background-color: var(--appearance-surface); }
</style>
<main id="grid">${markup}</main>
`;

function luminance(rgb) {
  const [red, green, blue] = rgb.map((value) => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return red * 0.2126 + green * 0.7152 + blue * 0.0722;
}

function contrast(first, second) {
  const a = luminance(first);
  const b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

let failed = false;
for (const [engine, type] of Object.entries({ chromium, firefox, webkit })) {
  const browser = await type.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: columns * width, height: Math.ceil(colors.length / columns) * height },
      deviceScaleFactor: 1,
    });
    await page.setContent(fixture);
    let textMinimum = Infinity;
    let borderMinimum = Infinity;
    let textFailures = 0;
    let borderFailures = 0;
    const foregrounds = [];
    for (const surface of surfaces) {
      await page.evaluate(({ scheme, token, value }) => {
        const root = document.documentElement;
        root.style.colorScheme = scheme;
        root.style.setProperty("--background", value);
        root.style.setProperty(`--${token}`, value);
        root.style.setProperty("--appearance-surface", `var(--${token})`);
      }, surface);
      const screenshot = await page.screenshot({ animations: "disabled" });
      const { data, info } = await sharp(screenshot).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      const pixel = (x, y) => {
        const offset = (y * info.width + x) * info.channels;
        return [...data.subarray(offset, offset + 3)];
      };
      foregrounds.push(pixel(15, 6).join(","));
      for (let index = 0; index < colors.length; index++) {
        const x = (index % columns) * width;
        const y = Math.floor(index / columns) * height + 6;
        const text = contrast(pixel(x + 5, y), pixel(x + 15, y));
        const border = contrast(pixel(x + 22, y), pixel(x + 35, y));
        textMinimum = Math.min(textMinimum, text);
        borderMinimum = Math.min(borderMinimum, border);
        if (text < 4.5) {
          textFailures++;
        }
        if (border < 3) {
          borderFailures++;
        }
      }
    }
    await page.setContent(`
<style>
body { margin: 0; }
.presets { display: flex; }
.preset { width: 20px; height: 20px; display: flex; }
.preset > span { width: 10px; height: 20px; }
.color-picker-check { background-color: currentColor; }
</style>
<main class="presets">${presets
      .map(
        ({ color, checkColor }) =>
          `<div class="preset"><span style="background:${color}"></span><span class="color-picker-check" style="color:${checkColor}"></span></div>`,
      )
      .join("")}</main>
`);
    const presetScreenshot = await page.screenshot({ animations: "disabled" });
    const presetPixels = await sharp(presetScreenshot).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const presetPixel = (x) => {
      const offset = (5 * presetPixels.info.width + x) * presetPixels.info.channels;
      return [...presetPixels.data.subarray(offset, offset + 3)];
    };
    const presetResults = presets.map(({ label, color, checkColor }, index) => {
      const background = presetPixel(index * 20 + 5);
      const ink = presetPixel(index * 20 + 15);
      const black = contrast(background, [0, 0, 0]);
      const white = contrast(background, [255, 255, 255]);
      const ratio = contrast(background, ink);
      const expected = white >= 3 ? "white" : "black";
      const matchesInk = ink.every((channel) => channel === (checkColor === "white" ? 255 : 0));
      return { label, color, checkColor, ink, ratio, black, white, expected, matchesInk };
    });
    const checkMinimum = Math.min(...presetResults.map((sample) => sample.ratio));
    const checkFailures = presetResults.filter((sample) => sample.ratio < 3 || !sample.matchesInk).length;
    const policyFailures = presetResults.filter((sample) => sample.checkColor !== sample.expected);
    if (policyFailures.length > 0) {
      console.error(JSON.stringify({ engine, policyFailures }));
    }
    const themeSwitch = foregrounds[0] !== foregrounds[1];
    const result = {
      engine,
      version: browser.version(),
      samples: colors.length * surfaces.length,
      textMinimum,
      borderMinimum,
      textFailures,
      borderFailures,
      checkMinimum,
      checkFailures,
      policyFailures: policyFailures.length,
      presetResults,
      themeSwitch,
    };
    console.log(JSON.stringify(result));
    if (textFailures > 0 || borderFailures > 0 || checkFailures > 0 || policyFailures.length > 0 || !themeSwitch) {
      failed = true;
    }
  } finally {
    await browser.close();
  }
}
if (failed) {
  process.exitCode = 1;
}
