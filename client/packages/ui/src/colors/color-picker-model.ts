import { DEFAULT_APPEARANCE_COLOR, isAppearanceColor } from "./appearance-color";

/** Prefer white check ink where it meets 3:1; CI measures every fixed pair in three engines. */
export const appearancePresets = [
  { label: "Red", color: "oklch(0.637 0.237 25.331)", checkColor: "white" },
  { label: "Orange", color: "oklch(0.705 0.213 47.604)", checkColor: "black" },
  { label: "Amber", color: "oklch(0.769 0.188 70.08)", checkColor: "black" },
  { label: "Yellow", color: "oklch(0.795 0.184 86.047)", checkColor: "black" },
  { label: "Lime", color: "oklch(0.768 0.233 130.85)", checkColor: "black" },
  { label: "Green", color: "oklch(0.6 0.15 160)", checkColor: "white" },
  { label: "Teal", color: "oklch(0.704 0.14 182.503)", checkColor: "black" },
  { label: "Cyan", color: "oklch(0.715 0.143 215.221)", checkColor: "black" },
  { label: "Blue", color: "oklch(0.623 0.214 259.815)", checkColor: "white" },
  { label: "Indigo", color: "oklch(0.585 0.233 277.117)", checkColor: "white" },
  { label: "Purple", color: "oklch(0.627 0.265 303.9)", checkColor: "white" },
  { label: "Pink", color: "oklch(0.656 0.241 354.308)", checkColor: "white" },
  { label: "Rose", color: "oklch(0.645 0.246 16.439)", checkColor: "white" },
  { label: "Light gray", color: "oklch(0.75 0 0)", checkColor: "black" },
  { label: "Gray", color: DEFAULT_APPEARANCE_COLOR, checkColor: "white" },
  { label: "Charcoal", color: "oklch(0.3 0 0)", checkColor: "white" },
] as const;

export const appearanceChannels = [
  { label: "Lightness", min: 0, max: 1, step: 0.01 },
  { label: "Chroma", min: 0, max: 0.4, step: 0.005 },
  { label: "Hue", min: 0, max: 359, step: 1 },
] as const;

export function appearanceComponents(color: string) {
  const safe = isAppearanceColor(color) ? color : DEFAULT_APPEARANCE_COLOR;
  return safe.slice(6, -1).split(" ").map(Number);
}

/** Edit one OKLCH channel, preserving the other channels without color-space conversion. */
export function changeAppearanceChannel(color: string, index: number, value: number): string {
  const components = appearanceComponents(color);
  const next = components.map((component, position) => (position === index ? value : component));
  const result = "oklch(" + next.map((component) => Number(component.toFixed(6))).join(" ") + ")";
  if (isAppearanceColor(result)) {
    return result;
  }
  return isAppearanceColor(color) ? color : DEFAULT_APPEARANCE_COLOR;
}
