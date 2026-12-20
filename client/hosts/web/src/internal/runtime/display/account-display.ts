export type ThemeColor = "indigo" | "blue";

export type AccountDisplay = { themeColor: ThemeColor };

const endpoint = "/api/bff/v0/me/display";

function isThemeColor(value: unknown): value is ThemeColor {
  return value === "indigo" || value === "blue";
}

/// Reads the signed-in user's display settings from their account.
export async function fetchAccountDisplay(signal?: AbortSignal): Promise<AccountDisplay | undefined> {
  const response = await fetch(endpoint, { ...(signal ? { signal } : {}), headers: { Accept: "application/json" } });
  if (!response.ok) {
    return;
  }
  const body = (await response.json()) as { data?: { themeColor?: unknown } };
  const themeColor = body.data?.themeColor;

  return isThemeColor(themeColor) ? { themeColor } : undefined;
}

/// Stores the signed-in user's display settings on their account.
export async function saveAccountDisplay(display: AccountDisplay): Promise<boolean> {
  const response = await fetch(endpoint, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(display),
  });

  return response.ok;
}
