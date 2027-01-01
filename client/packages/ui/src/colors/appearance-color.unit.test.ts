import { describe, expect, it } from "vitest";

import { appearanceColorStyle, DEFAULT_APPEARANCE_COLOR } from "./appearance-color";
import { Features } from "../../../../test/tags";

describe("appearance color input", { tags: [Features.UiKit] }, () => {
  it.each(["oklch(0.55 0 0)", "oklch(0.637 0.237 25.331)", "oklch(1.000000 0.400000 359.999999)"])(
    "preserves valid opaque OKLCH %s",
    (color) => {
      expect(appearanceColorStyle(color, "card")).toEqual({
        "--x-appearance-color": color,
        "--x-appearance-surface": "var(--card)",
      });
    },
  );

  it.each([
    "",
    "#ff0000",
    "oklch(1.01 0 0)",
    "oklch(0.5 0.400001 0)",
    "oklch(0.5 0.1 360)",
    "oklch(0.5 0.1 20 / 0.5)",
    "oklch(0.5 0.1 20);background:red",
    "oklch(0.5 0.1 20)\n",
    "oklch(0." + "0".repeat(100_000) + " 0 0)",
  ])("falls back to neutral for malformed or oversized input", (color) => {
    expect(appearanceColorStyle(color)["--x-appearance-color"]).toBe(DEFAULT_APPEARANCE_COLOR);
  });

  it("uses the default for missing metadata", () => {
    expect(appearanceColorStyle()["--x-appearance-color"]).toBe(DEFAULT_APPEARANCE_COLOR);
  });
});
