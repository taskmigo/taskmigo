import "server-only";

import { isLocalePreference, resolveLocale, type Locale, type LocalePreference } from "@taskmigo/foundation/locale";
import { cookies, headers } from "next/headers";
import { cache } from "react";

import { getSession, SessionRenewalError } from "#/internal/server/auth/index.ts";

export const localeCookieName = "taskmigo-locale";

export const readLocalePreference = cache(async (): Promise<LocalePreference> => {
  const store = await cookies();
  const value = store.get(localeCookieName)?.value;

  return isLocalePreference(value) ? value : "provider";
});

/** The language is a convenience: a page that needs no login must render while the session store is unavailable. */
async function sessionLocale(): Promise<string | undefined> {
  try {
    const session = await getSession();

    return session?.user.locale;
  } catch (error) {
    if (error instanceof SessionRenewalError) {
      return;
    }
    throw error;
  }
}

export const resolveRequestLocale = cache(async (): Promise<Locale> => {
  // Reading the request first opts the page into dynamic rendering before any configuration is required.
  const requestHeaders = await headers();
  const [preference, provider] = await Promise.all([readLocalePreference(), sessionLocale()]);

  return resolveLocale({
    preference,
    provider,
    acceptLanguage: requestHeaders.get("accept-language"),
  });
});
