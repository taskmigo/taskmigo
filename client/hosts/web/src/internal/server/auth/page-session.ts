import "server-only";

import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";

import { getSession, SessionRenewalError } from "./index";
import { returnToHeader, signInPath } from "#/internal/shared/auth-navigation.ts";

export const requirePageSession = cache(async () => {
  const requestHeaders = await headers();
  const target = requestHeaders.get(returnToHeader);

  // The proxy marks each page request that it lets through. Any other address, such as /favicon.ico, is not a page and
  // must not start a sign-in, because that replaces the sign-in that the visitor is in the middle of.
  if (target === null) {
    notFound();
  }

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
