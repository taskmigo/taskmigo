import { describe, expect, it } from "vitest";

import { DEFAULT_APPEARANCE_COLOR, isAppearanceColor } from "./appearance-color";
import { appearanceComponents, appearancePresets, changeAppearanceChannel } from "./color-picker-model";

describe("OKLCH color picker", () => {
  it("offers distinct valid wire colors including the neutral default", () => {
    const colors = appearancePresets.map((preset) => preset.color);
    expect(colors.every((color) => isAppearanceColor(color))).toBe(true);
    expect(new Set(colors).size).toBe(colors.length);
    expect(colors).toContain(DEFAULT_APPEARANCE_COLOR);
  });

  it("keeps the selected check white on the approved darker presets and black on lighter presets", () => {
    expect(appearancePresets.filter((preset) => preset.checkColor === "white").map((preset) => preset.label)).toEqual([
      "Red",
      "Green",
      "Blue",
      "Indigo",
      "Purple",
      "Pink",
      "Rose",
      "Gray",
      "Charcoal",
    ]);
    expect(appearancePresets.filter((preset) => preset.checkColor === "black").map((preset) => preset.label)).toEqual([
      "Orange",
      "Amber",
      "Yellow",
      "Lime",
      "Teal",
      "Cyan",
      "Light gray",
    ]);
  });

  it("edits each channel without converting or rounding the other channels", () => {
    const color = "oklch(0.637123 0.237456 25.331789)";
    expect(changeAppearanceChannel(color, 0, 0.8)).toBe("oklch(0.8 0.237456 25.331789)");
    expect(changeAppearanceChannel(color, 1, 0.1)).toBe("oklch(0.637123 0.1 25.331789)");
    expect(changeAppearanceChannel(color, 2, 120)).toBe("oklch(0.637123 0.237456 120)");
  });

  it("rejects invalid channel values and recovers invalid input", () => {
    expect(changeAppearanceChannel(DEFAULT_APPEARANCE_COLOR, 0, 1.1)).toBe(DEFAULT_APPEARANCE_COLOR);
    expect(changeAppearanceChannel(DEFAULT_APPEARANCE_COLOR, 2, 360)).toBe(DEFAULT_APPEARANCE_COLOR);
    expect(changeAppearanceChannel(DEFAULT_APPEARANCE_COLOR, 1, Number.NaN)).toBe(DEFAULT_APPEARANCE_COLOR);
    expect(appearanceComponents("invalid")).toEqual([0.55, 0, 0]);
    expect(changeAppearanceChannel("invalid", 0, 0.8)).toBe("oklch(0.8 0 0)");
  });
});
