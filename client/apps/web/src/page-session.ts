import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { getSession } from "#/auth.ts";
import { returnToHeader, routes, signInPath } from "#/routes.ts";

export const requirePageSession = cache(async () => {
  const session = await getSession();
  if (!session) {
    const requestHeaders = await headers();
    redirect(signInPath(requestHeaders.get(returnToHeader) ?? routes.overview));
  }

  return session;
});
