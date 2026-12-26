import { useSyncExternalStore } from "react";

import type { AccountSettings } from "@taskmigo/protocol";
import { localPreference } from "./local-preference";
import { runThemeTransition } from "./theme-transition";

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

type DisplayState = { appearance: Appearance; themeColor: ThemeColor };

// #637: Keep the complete pending state, not just the most recent callback. Appearance and
// theme color can arrive in either order while the browser is still capturing the old frame.
let pending: DisplayState | undefined;

function appliedAppearance(): Appearance {
  const classes = document.documentElement.classList;

  if (classes.contains("dark")) {
    return "dark";
  }

  if (classes.contains("light")) {
    return "light";
  }

  return "system";
}

function desiredState(): DisplayState {
  if (pending) {
    return pending;
  }

  const root = document.documentElement;
  const themeColor = root.dataset["themeColor"];
  if (themeColor !== "indigo" && themeColor !== "blue") {
    return { appearance: appearancePreference.read(), themeColor: themeColorPreference.read() };
  }

  const appearance = appliedAppearance();

  return { appearance, themeColor };
}

function isDark(appearance: Appearance) {
  return appearance === "dark" || (appearance === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
}

function applyRoot(state: DisplayState) {
  const root = document.documentElement;
  root.classList.toggle("light", state.appearance === "light");
  root.classList.toggle("dark", state.appearance === "dark");
  root.dataset["themeColor"] = state.themeColor;
}

export function restoreDisplayPreferences() {
  if (!pending) {
    applyRoot({ appearance: appearancePreference.read(), themeColor: themeColorPreference.read() });
  }
}

function changeDisplayPreferences(next: DisplayState) {
  const desired = desiredState();
  if (next.appearance === desired.appearance && next.themeColor === desired.themeColor) {
    return;
  }

  const root = document.documentElement;

  const appliedColor = root.dataset["themeColor"];

  const animate =
    appliedColor !== undefined &&
    (isDark(appliedAppearance()) !== isDark(next.appearance) || appliedColor !== next.themeColor);

  // #637: Persist the request now; a reload can discard the document before its snapshot callback.
  pending = next;
  if (desired.appearance !== next.appearance || appearancePreference.read() !== next.appearance) {
    appearancePreference.store(next.appearance);
  }
  if (desired.themeColor !== next.themeColor || themeColorPreference.read() !== next.themeColor) {
    themeColorPreference.store(next.themeColor);
  }

  runThemeTransition(() => {
    pending = undefined;
    applyRoot(next);
  }, animate);
}

export function setAppearance(appearance: Appearance) {
  const desired = desiredState();
  if (desired.appearance === appearance && appearancePreference.read() !== appearance) {
    appearancePreference.store(appearance);
  }
  changeDisplayPreferences({ ...desired, appearance });
}

export function toggleAppearance() {
  setAppearance(isDark(desiredState().appearance) ? "light" : "dark");
}

export function setThemeColor(themeColor: ThemeColor) {
  const desired = desiredState();
  if (desired.themeColor === themeColor && themeColorPreference.read() !== themeColor) {
    themeColorPreference.store(themeColor);
  }
  changeDisplayPreferences({ ...desired, themeColor });
}
