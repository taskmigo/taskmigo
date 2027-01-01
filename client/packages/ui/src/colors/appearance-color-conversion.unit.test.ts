import { formatHex, oklch, rgb } from "culori";
import { describe, expect, it } from "vitest";

import {
  appearanceColorToHex,
  changeAppearanceHex,
  hexToAppearanceColor,
  roundWire,
} from "./appearance-color-conversion";
import { Features } from "../../../../test/tags";

function roundReference(value: number) {
  return Number(value.toFixed(6));
}

function assertMatchesReference(hex: string) {
  const reference = oklch(hex);
  if (!reference) {
    throw new Error(`Culori could not convert ${hex}`);
  }
  const chroma = roundReference(reference.c);
  const hue = chroma === 0 ? 0 : roundReference(((reference.h ?? 0) + 360) % 360) % 360;
  const wire = `oklch(${roundReference(reference.l)} ${chroma} ${hue})`;
  expect(hexToAppearanceColor(hex)).toBe(wire);
  expect(appearanceColorToHex(wire)).toBe(formatHex(rgb(wire)));
}

describe("six-decimal wire rounding", { tags: [Features.UiKit] }, () => {
  it.each([
    0,
    -0,
    0.000_000_5,
    0.123_456_5,
    0.999_999_5,
    359.999_999_5,
    360,
    -0.000_000_5,
    360.1,
    Number.NaN,
    Infinity,
    -Infinity,
  ])("matches toFixed at boundary %s", (value) => {
    expect(roundWire(value)).toBe(roundReference(value));
  });

  it("matches toFixed around rounding boundaries across the channel domains", () => {
    let checked = 0;
    for (const limit of [400_000, 1_000_000, 360_000_000]) {
      for (let index = 0; index < 10_000; index++) {
        const midpoint = (((index * 104_729) % limit) + 0.5) / 1_000_000;
        const epsilon = Number.EPSILON * Math.max(1, midpoint);
        for (const value of [midpoint - epsilon, midpoint, midpoint + epsilon]) {
          if (!Object.is(roundWire(value), roundReference(value))) {
            throw new Error(`Wire rounding differs from toFixed for ${value}`);
          }
          checked++;
        }
      }
    }
    expect(checked).toBe(90_000);
  });
});

describe("opaque HEX conversion", { tags: [Features.UiKit] }, () => {
  it("converts primary colors to the expected OKLCH coordinates", () => {
    const red = hexToAppearanceColor("#ff0000");
    expect(red).toBe("oklch(0.627955 0.257683 29.23388)");
    expect(hexToAppearanceColor("#000000")).toBe("oklch(0 0 0)");
    expect(hexToAppearanceColor("#FFFFFF")).toBe("oklch(1 0 0)");
  });

  it("matches Culori's CSS string conversion at channel boundaries and across the RGB cube", () => {
    const channels = [0, 1, 2, 10, 11, 12, 63, 127, 128, 254, 255];

    for (const red of channels) {
      for (const green of channels) {
        for (const blue of channels) {
          const packed = (red << 16) | (green << 8) | blue;
          assertMatchesReference("#" + packed.toString(16).padStart(6, "0"));
        }
      }
    }

    for (let gray = 0; gray < 256; gray++) {
      assertMatchesReference("#" + gray.toString(16).padStart(2, "0").repeat(3));
    }
  });

  it("matches the original transfer function for every byte and near-neutral colors", () => {
    for (let channel = 0; channel < 256; channel++) {
      const hex = channel.toString(16).padStart(2, "0");

      const neighbor = Math.min(channel + 1, 255)
        .toString(16)
        .padStart(2, "0");

      assertMatchesReference(`#${hex}007f`);
      assertMatchesReference(`#7f${hex}00`);
      assertMatchesReference(`#007f${hex}`);
      assertMatchesReference(`#${neighbor}${hex}${hex}`);
      assertMatchesReference(`#${hex}${neighbor}${hex}`);
      assertMatchesReference(`#${hex}${hex}${neighbor}`);
    }
  });

  it("preserves the CSS parser projection of valid noncanonical wire values", () => {
    for (const wire of [
      "oklch(0.000000 0.000000 359.999999)",
      "oklch(1.000000 0 180)",
      "oklch(0.55 0 0.000000)",
      "oklch(0.637 0.237 25.331000)",
      "oklch(0.55 0.400000 359.999999)",
    ]) {
      const reference = rgb(wire);

      const inGamut =
        reference &&
        [reference.r, reference.g, reference.b].every(
          (channel) => Number.isFinite(channel) && channel >= -0.000_05 && channel <= 1 + 0.000_05,
        );

      expect(appearanceColorToHex(wire)).toBe(inGamut ? formatHex(reference) : undefined);
    }
  });

  it("rejects malformed, shorthand and alpha colors", () => {
    for (const hex of ["", "#abc", "#12345678", "red", "#fffffg", "#123456\n"]) {
      expect(hexToAppearanceColor(hex)).toBeUndefined();
    }
  });

  it("preserves existing OKLCH when the same projected HEX is selected", () => {
    const original = "oklch(0.637 0.237 25.331)";
    const hex = appearanceColorToHex(original);
    expect(hex).toBeDefined();
    expect(changeAppearanceHex(original, hex ?? "")).toBe(original);
    expect(changeAppearanceHex(original, (hex ?? "").toUpperCase())).toBe(original);
    expect(changeAppearanceHex(original, "#")).toBe("#");
  });

  it.each([
    "oklch(0.5  0.1 20)",
    "oklch(0.5\t0.1 20)",
    "oklch(0.5 0.1 20 )",
    "oklch(0.5 0.1)",
    "oklch(0.5 0.1 20 0)",
    "oklch(0.5 0.1 20)\n",
    "oklch(0.5 0.400001 20)",
    "oklch(0.5 0.1 360)",
    "oklch(0.5 0.1 20 / 0.5)",
  ])("rejects malformed wire input %s before decoding channels", (wire) => {
    expect(appearanceColorToHex(wire)).toBeUndefined();
  });

  it("does not silently clip a wide-gamut color into HEX", () => {
    expect(appearanceColorToHex("oklch(0.7 0.4 30)")).toBeUndefined();
    expect(appearanceColorToHex("invalid")).toBeUndefined();
  });
});
