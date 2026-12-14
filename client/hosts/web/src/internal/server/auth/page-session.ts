import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { getSession } from "./index";
import { defaultAuthenticatedPath, returnToHeader, signInPath } from "#/internal/shared/auth-navigation.ts";

export const requirePageSession = cache(async () => {
  const session = await getSession();
  if (!session) {
    const requestHeaders = await headers();
    redirect(signInPath(requestHeaders.get(returnToHeader) ?? defaultAuthenticatedPath));
  }

  return session;
});
