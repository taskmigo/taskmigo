import { describe, expect, it } from "vitest";
import { defaultAppearance, resolveAppearance } from "./AppearanceBadge.tsx";

describe("the appearance of a record", () => {
  it("keeps recognized metadata", () => {
    expect(resolveAppearance({ color: "oklch(0.637 0.237 25.331)", icon: "BUG" })).toEqual({
      color: "oklch(0.637 0.237 25.331)",
      icon: "BUG",
    });
  });

  it.each([
    undefined,
    { color: "#ff0000", icon: "BUG" },
    { color: "oklch(0.637 0.237 25.331)", icon: "unknown" },
    { color: "oklch(0.637 0.237 25.331)", icon: "constructor" },
    { icon: "BUG" },
    { color: 42, icon: [] },
    { color: "oklch(0.637 0.237 25.331)", icon: undefined },
  ])("falls back to neutral for missing or unrecognized metadata", (value) => {
    expect(resolveAppearance(value)).toEqual(defaultAppearance);
  });
});
