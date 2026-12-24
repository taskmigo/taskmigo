import "server-only";

import { getConfig } from "@taskmigo/config/server";
import { appPageEnvelope, type AppPage } from "@taskmigo/protocol";
import { getLocale } from "next-intl/server";
import { cookies } from "next/headers";
import { getAuth, SessionRenewalError } from "#/internal/server/auth/index.ts";
import { requirePageSession } from "#/internal/server/auth/page-session.ts";

type AppPageResult = { ok: true; value: AppPage } | { ok: false; status: number };

const unavailable = { ok: false, status: 503 } as const;

/** Reads the page at a workspace path for the signed-in user. The backend decides whether the user may see it. */
export async function readAppPage(path: string): Promise<AppPageResult> {
  await requirePageSession();
  const { manager, sessions } = getAuth();
  const reference = sessions.read(await cookies());

  if (!reference) {
    return unavailable;
  }

  const url = new URL("/api/v0/apps/pages", getConfig().apiInternalUrl);

  url.searchParams.set("path", path);
  url.searchParams.set("locale", await getLocale());

  let response;

  try {
    const { accessToken } = await manager.authorize(reference);
    response = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" });
  } catch (error) {
    if (error instanceof SessionRenewalError || error instanceof TypeError) {
      return unavailable;
    }
    throw error;
  }
  if (!response.ok) {
    return { ok: false, status: response.status };
  }

  return { ok: true, value: appPageEnvelope.parse(await response.json()).data };
}
