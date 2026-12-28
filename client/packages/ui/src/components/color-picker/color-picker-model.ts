import { DEFAULT_APPEARANCE_COLOR } from "../../colors/appearance-color";

/**
 * Opaque sRGB presets retain their prior rendered colors and white-first check ink.
 * Legacy OKLCH values are recognized without silently converting an existing draft.
 */
export const appearancePresets = [
  { label: "Red", hex: "#fb2c36", legacyColor: "oklch(0.637 0.237 25.331)", checkColor: "white" },
  { label: "Orange", hex: "#ff6900", legacyColor: "oklch(0.705 0.213 47.604)", checkColor: "black" },
  { label: "Amber", hex: "#fe9a00", legacyColor: "oklch(0.769 0.188 70.08)", checkColor: "black" },
  { label: "Yellow", hex: "#f0b100", legacyColor: "oklch(0.795 0.184 86.047)", checkColor: "black" },
  { label: "Lime", hex: "#7ccf00", legacyColor: "oklch(0.768 0.233 130.85)", checkColor: "black" },
  { label: "Green", hex: "#009a60", legacyColor: "oklch(0.6 0.15 160)", checkColor: "white" },
  { label: "Teal", hex: "#00bba7", legacyColor: "oklch(0.704 0.14 182.503)", checkColor: "black" },
  { label: "Cyan", hex: "#00b8db", legacyColor: "oklch(0.715 0.143 215.221)", checkColor: "black" },
  { label: "Blue", hex: "#2b7fff", legacyColor: "oklch(0.623 0.214 259.815)", checkColor: "white" },
  { label: "Indigo", hex: "#615fff", legacyColor: "oklch(0.585 0.233 277.117)", checkColor: "white" },
  { label: "Purple", hex: "#ad46ff", legacyColor: "oklch(0.627 0.265 303.9)", checkColor: "white" },
  { label: "Pink", hex: "#f6339a", legacyColor: "oklch(0.656 0.241 354.308)", checkColor: "white" },
  { label: "Rose", hex: "#ff2056", legacyColor: "oklch(0.645 0.246 16.439)", checkColor: "white" },
  { label: "Light gray", hex: "#aeaeae", legacyColor: "oklch(0.75 0 0)", checkColor: "black" },
  { label: "Gray", hex: "#717171", legacyColor: DEFAULT_APPEARANCE_COLOR, checkColor: "white" },
  { label: "Charcoal", hex: "#2e2e2e", legacyColor: "oklch(0.3 0 0)", checkColor: "white" },
] as const;
