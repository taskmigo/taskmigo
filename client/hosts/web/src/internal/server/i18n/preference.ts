import "server-only";

import { isLocalePreference, resolveLocale, type Locale, type LocalePreference } from "@taskmigo/foundation/locale";
import { cookies, headers } from "next/headers";
import { cache } from "react";

import { getSession } from "#/internal/server/auth/index.ts";

export const localeCookieName = "taskmigo-locale";

export const readLocalePreference = cache(async (): Promise<LocalePreference> => {
  const store = await cookies();
  const value = store.get(localeCookieName)?.value;

  return isLocalePreference(value) ? value : "provider";
});

export const resolveRequestLocale = cache(async (): Promise<Locale> => {
  // Reading the request first opts the page into dynamic rendering before any configuration is required.
  const requestHeaders = await headers();
  const [preference, session] = await Promise.all([readLocalePreference(), getSession()]);

  return resolveLocale({
    preference,
    provider: session?.user.locale,
    acceptLanguage: requestHeaders.get("accept-language"),
  });
});
