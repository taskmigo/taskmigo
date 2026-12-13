import { convertLrgbToOklab, convertRgbToLrgb, formatHex, oklch, rgb } from "culori";

import { isAppearanceColor } from "./appearance-color";

const hexPattern = /^#[\da-f]{6}$/i;

// Each opaque 8-bit channel has only 256 possible linear-light values.
// Use Culori's own transfer function and retain binary64 precision.
const linearSrgb = Float64Array.from(
  { length: 256 },
  (_, channel) => convertRgbToLrgb({ r: channel / 255, g: 0, b: 0 }).r,
);

// Six-decimal wire quantization can put an sRGB boundary channel just outside [0, 1].
// This allowance is far below half of one 8-bit channel step; the exhaustive test
// checks every 24-bit color, including gamut boundaries, through the actual wire format.
const wireRoundingAllowance = 0.000_05;

function isChannelInWireGamut(channel: number) {
  return Number.isFinite(channel) && channel >= -wireRoundingAllowance && channel <= 1 + wireRoundingAllowance;
}

/** Preserve six-place toFixed semantics while avoiding decimal parsing for ordinary channels. */
export function roundWire(value: number) {
  if (!(value >= 0 && value <= 360)) {
    return Number(value.toFixed(6));
  }

  const scaled = value * 1_000_000;
  const rounded = Math.round(scaled);
  // In this bounded range, a rounded product can cross a half-integer only
  // by landing exactly on it. Let toFixed resolve these ambiguous ties.
  if (rounded - scaled === 0.5) {
    return Number(value.toFixed(6));
  }

  // Division rounds the exact decimal rational to binary64; normalize -0.
  return rounded === 0 ? 0 : rounded / 1_000_000;
}

/** Convert only opaque six-digit sRGB HEX to the API's bounded canonical OKLCH. */
export function hexToAppearanceColor(hex: string): string | undefined {
  if (hex.length !== 7 || !hexPattern.test(hex)) {
    return undefined;
  }
  // The validated six-digit HEX is already a packed 24-bit sRGB value.
  const packed = Number.parseInt(hex.slice(1), 16);
  const red = packed >>> 16;
  const green = (packed >>> 8) & 255;
  const blue = packed & 255;
  const r = linearSrgb[red];
  const g = linearSrgb[green];
  const b = linearSrgb[blue];
  if (r === undefined || g === undefined || b === undefined) {
    return undefined;
  }
  // Preserve Culori's original achromatic path for neutral colors.
  // Convert linear RGB directly to OKLab to avoid a generic RGB fallback.

  const converted =
    red === green && green === blue
      ? oklch({ mode: "rgb", r: red / 255, g: green / 255, b: blue / 255 })
      : oklch(convertLrgbToOklab({ r, g, b }));

  if (!converted) {
    return undefined;
  }
  const lightness = roundWire(converted.l);
  const chroma = roundWire(converted.c);
  const hue = chroma === 0 ? 0 : roundWire(((converted.h ?? 0) + 360) % 360) % 360;
  // roundWire produces at most six decimal places. Within the wire bounds,
  // JS number serialization cannot use exponent notation (nonzero >= 1e-6).
  // Validate the generated channels before serializing; external input still
  // goes through the complete isAppearanceColor grammar.
  if (!(lightness >= 0 && lightness <= 1 && chroma >= 0 && chroma <= 0.4 && hue >= 0 && hue < 360)) {
    return undefined;
  }

  return `oklch(${lightness} ${chroma} ${hue})`;
}

/** Return the 8-bit sRGB projection, never silently gamut-map a wide-gamut draft. */
export function appearanceColorToHex(color: string): string | undefined {
  if (!isAppearanceColor(color)) {
    return undefined;
  }
  // The wire validator guarantees exactly three bounded numeric channels.
  // Locate the two separators without allocating an intermediate array.
  const firstSeparator = color.indexOf(" ", 6);
  const secondSeparator = color.indexOf(" ", firstSeparator + 1);

  const converted = rgb({
    mode: "oklch",
    l: Number(color.slice(6, firstSeparator)),
    c: Number(color.slice(firstSeparator + 1, secondSeparator)),
    h: Number(color.slice(secondSeparator + 1, -1)),
  });

  if (
    !converted ||
    !isChannelInWireGamut(converted.r) ||
    !isChannelInWireGamut(converted.g) ||
    !isChannelInWireGamut(converted.b)
  ) {
    return undefined;
  }

  return formatHex(converted);
}

/** Keep the exact OKLCH draft if the selected HEX is already its sRGB projection. */
export function changeAppearanceHex(current: string, next: string): string {
  const converted = hexToAppearanceColor(next);
  if (!converted) {
    return next;
  }

  return appearanceColorToHex(current) === next.toLowerCase() ? current : converted;
}
