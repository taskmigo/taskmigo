import { isLocalePreference, type LocalePreference } from "@taskmigo/foundation/locale";

const endpoint = "/api/bff/v0/me/language";

/// Reads the signed-in user's language setting from their account.
export async function fetchAccountLanguage(signal?: AbortSignal): Promise<LocalePreference | undefined> {
  const response = await fetch(endpoint, { ...(signal ? { signal } : {}), headers: { Accept: "application/json" } });
  if (!response.ok) {
    return;
  }
  const body = (await response.json()) as { data?: { language?: unknown } };
  const language = body.data?.language;

  return isLocalePreference(language) ? language : undefined;
}

/// Stores the signed-in user's language setting on their account.
export async function saveAccountLanguage(language: LocalePreference): Promise<boolean> {
  const response = await fetch(endpoint, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ language }),
  });

  return response.ok;
}
