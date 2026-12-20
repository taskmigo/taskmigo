import { useSyncExternalStore } from "react";

import type { AccountSettings } from "@taskmigo/protocol";
import { localPreference } from "./local-preference";

type ThemeColor = AccountSettings["themeColor"];

export type Appearance = "system" | "light" | "dark";

/// The theme color chosen on the account; the browser copy only speeds up the first paint.
export const themeColorPreference = localPreference<ThemeColor>("taskmigo-theme-color", "indigo", ["indigo", "blue"]);

export const appearancePreference = localPreference<Appearance>("taskmigo-appearance", "system", [
  "system",
  "light",
  "dark",
]);

export function usePreference<Value extends string>(preference: ReturnType<typeof localPreference<Value>>) {
  return useSyncExternalStore(preference.subscribe, preference.read, () => preference.fallback);
}

/** Lets colors fade while the theme changes, without keeping transitions on every element. */
export function animateThemeChange() {
  const root = document.documentElement;

  root.dataset["themeAnimating"] = "";

  globalThis.setTimeout(() => {
    delete root.dataset["themeAnimating"];
  }, 300);
}

export function setAppearance(value: Appearance) {
  animateThemeChange();
  document.documentElement.classList.remove("light", "dark");
  if (value !== "system") {
    document.documentElement.classList.add(value);
  }
  appearancePreference.store(value);
}
