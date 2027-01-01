import { describe, expect, it } from "vitest";

import { DEFAULT_APPEARANCE_COLOR, isAppearanceColor } from "../../colors/appearance-color";
import { appearanceColorToHex, hexToAppearanceColor } from "../../colors/appearance-color-conversion";
import { appearancePresets } from "./color-picker-model";
import { Features } from "../../../../../test/tags";

describe("HEX color picker presets", { tags: [Features.UiKit] }, () => {
  it("offers distinct HEX colors that round-trip through valid OKLCH", () => {
    const colors = appearancePresets.map((preset) => preset.hex);
    expect(new Set(colors).size).toBe(16);
    for (const hex of colors) {
      const wire = hexToAppearanceColor(hex);
      expect(isAppearanceColor(wire)).toBe(true);
      expect(appearanceColorToHex(wire ?? "")).toBe(hex);
    }
    expect(appearancePresets.some((preset) => preset.legacyColor === DEFAULT_APPEARANCE_COLOR)).toBe(true);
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
});
