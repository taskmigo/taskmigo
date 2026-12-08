import { formatHex, oklch, rgb } from "culori";

import { isAppearanceColor } from "./appearance-color";

const hexPattern = /^#[\da-f]{6}$/i;

// Six-decimal wire quantization can put an sRGB boundary channel just outside [0, 1].
// This allowance is far below half of one 8-bit channel step; the exhaustive test
// checks every 24-bit color, including gamut boundaries, through the actual wire format.
const wireRoundingAllowance = 0.000_05;

function roundWire(value: number) {
  return Number(value.toFixed(6));
}

/** Convert only opaque six-digit sRGB HEX to the API's bounded canonical OKLCH. */
export function hexToAppearanceColor(hex: string): string | undefined {
  if (hex.length !== 7 || !hexPattern.test(hex)) {
    return undefined;
  }
  const converted = oklch(hex);
  if (!converted) {
    return undefined;
  }
  const lightness = roundWire(converted.l);
  const chroma = roundWire(converted.c);
  const hue = chroma === 0 ? 0 : roundWire(((converted.h ?? 0) + 360) % 360) % 360;
  const wire = `oklch(${lightness} ${chroma} ${hue})`;
  return isAppearanceColor(wire) ? wire : undefined;
}

/** Return the 8-bit sRGB projection, never silently gamut-map a wide-gamut draft. */
export function appearanceColorToHex(color: string): string | undefined {
  if (!isAppearanceColor(color)) {
    return undefined;
  }
  const converted = rgb(color);
  if (
    !converted ||
    [converted.r, converted.g, converted.b].some(
      (channel) => !Number.isFinite(channel) || channel < -wireRoundingAllowance || channel > 1 + wireRoundingAllowance,
    )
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
