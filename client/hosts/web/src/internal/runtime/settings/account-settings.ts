import { isLocalePreference, type LocalePreference } from "@taskmigo/foundation/locale";

export type ThemeColor = "indigo" | "blue";

export type AccountSettings = { language?: LocalePreference; themeColor?: ThemeColor };

const endpoint = "/api/bff/v0/me/settings";

function isThemeColor(value: unknown): value is ThemeColor {
  return value === "indigo" || value === "blue";
}

/// Reads the signed-in user's settings from their account; unsupported values are left out.
export async function fetchAccountSettings(signal?: AbortSignal): Promise<AccountSettings | undefined> {
  const response = await fetch(endpoint, { ...(signal ? { signal } : {}), headers: { Accept: "application/json" } });
  if (!response.ok) {
    return;
  }
  const body = (await response.json()) as { data?: { language?: unknown; themeColor?: unknown } };
  const { language, themeColor } = body.data ?? {};

  return {
    ...(isLocalePreference(language) ? { language } : {}),
    ...(isThemeColor(themeColor) ? { themeColor } : {}),
  };
}

/// Changes only the given settings on the signed-in user's account; omitted settings stay as they are.
export async function saveAccountSettings(changes: AccountSettings): Promise<boolean> {
  const response = await fetch(endpoint, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(changes),
  });

  return response.ok;
}
