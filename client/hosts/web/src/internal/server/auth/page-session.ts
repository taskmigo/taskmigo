import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { getSession, SessionRenewalError } from "./index";
import { defaultAuthenticatedPath, returnToHeader, signInPath } from "#/internal/shared/auth-navigation.ts";

export const requirePageSession = cache(async () => {
  const requestHeaders = await headers();
  const target = requestHeaders.get(returnToHeader) ?? defaultAuthenticatedPath;

  let session;
  try {
    session = await getSession();
  } catch (error) {
    if (error instanceof SessionRenewalError) {
      // #594: a page cannot answer 503. The proxy can, and it checks the session store again for the new request.
      redirect(target);
    }
    throw error;
  }
  if (!session) {
    redirect(signInPath(target));
  }

  return session;
});
