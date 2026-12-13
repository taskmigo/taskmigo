import type { CSSProperties } from "react";

export const DEFAULT_APPEARANCE_COLOR = "oklch(0.55 0 0)";

type AppearanceSurface = "background" | "card" | "muted" | "secondary" | "popover";

type AppearanceStyle = CSSProperties & {
  "--x-appearance-color": string;
  "--x-appearance-surface": string;
};

// Bound input length before matching the server's finite opaque OKLCH grammar.
const colorPattern =
  /^oklch\((0(?:\.\d{1,6})?|1(?:\.0{1,6})?) (0(?:\.[0-3]\d{0,5}|\.40{0,5})?) (0|[1-9]\d?|[12]\d{2}|3[0-5]\d)(\.\d{1,6})?\)$/;

/** Validate the same bounded opaque OKLCH grammar as the server. */
export function isAppearanceColor(color?: string): color is string {
  return color !== undefined && color.length <= 35 && color.endsWith(")") && colorPattern.test(color);
}

/** Only validate input and select a semantic token; CSS computes the appearance. */
export function appearanceColorStyle(color?: string, surface: AppearanceSurface = "background"): AppearanceStyle {
  return {
    "--x-appearance-color": isAppearanceColor(color) ? color : DEFAULT_APPEARANCE_COLOR,
    "--x-appearance-surface": `var(--${surface})`,
  };
}
