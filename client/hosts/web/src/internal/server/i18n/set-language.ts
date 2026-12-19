"use server";

import { isLocalePreference } from "@taskmigo/foundation/locale";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";

import { requirePageSession } from "#/internal/server/auth/page-session.ts";
import { localeCookieName } from "./preference.ts";

const oneYear = 60 * 60 * 24 * 365;

export async function setLanguage(value: string): Promise<void> {
  await requirePageSession();
  if (!isLocalePreference(value)) {
    return;
  }
  const store = await cookies();

  store.set(localeCookieName, value, { path: "/", maxAge: oneYear, sameSite: "lax", httpOnly: true });
  revalidatePath("/", "layout");
}
