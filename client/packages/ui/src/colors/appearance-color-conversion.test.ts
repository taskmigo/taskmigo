import { describe, expect, it } from "vitest";

import { appearanceColorToHex, changeAppearanceHex, hexToAppearanceColor } from "./appearance-color-conversion";

describe("opaque HEX conversion", () => {
  it("converts primary colors to the expected OKLCH coordinates", () => {
    const red = hexToAppearanceColor("#ff0000");
    expect(red).toBe("oklch(0.627955 0.257683 29.23388)");
    expect(hexToAppearanceColor("#000000")).toBe("oklch(0 0 0)");
    expect(hexToAppearanceColor("#FFFFFF")).toBe("oklch(1 0 0)");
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

  it("does not silently clip a wide-gamut color into HEX", () => {
    expect(appearanceColorToHex("oklch(0.7 0.4 30)")).toBeUndefined();
    expect(appearanceColorToHex("invalid")).toBeUndefined();
  });
});
