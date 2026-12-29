import { getConfig } from "@taskmigo/config/server";
import { type NextRequest, NextResponse } from "next/server";
import { getAuth, InvalidSessionError, SessionRenewalError } from "#/internal/server/auth/index.ts";
import { recordAuthOutcome } from "#/internal/server/telemetry/auth-outcome.ts";
import { defaultAuthenticatedPath, returnToHeader, signInPath } from "#/internal/shared/auth-navigation.ts";

const headers = { "Cache-Control": "private, no-store" };

const redirect = (path: string) => NextResponse.redirect(new URL(path, getConfig().appUrl), { status: 303, headers });

function unavailable() {
  return new NextResponse("Authentication temporarily unavailable. Reload this page to try again.", {
    status: 503,
    headers: { ...headers, "Retry-After": "5" },
  });
}

export async function proxy(request: NextRequest) {
  // Speculative requests must neither rotate credentials nor initiate OAuth.
  if (
    request.headers.has("next-router-prefetch") ||
    ["purpose", "sec-purpose"].some((name) => request.headers.get(name)?.toLowerCase().includes("prefetch"))
  ) {
    return new NextResponse(undefined, { status: 204, headers });
  }

  const { pathname, search } = request.nextUrl;
  const home = pathname === "/";

  const target =
    pathname + (request.headers.has("rsc") ? search.replace(/([?&])_rsc=[^&]*&?/, "$1").replace(/[?&]$/, "") : search);

  const { manager, sessions, isActive } = getAuth();
  const reference = sessions.read(request.cookies);

  const anonymous = () => (home ? NextResponse.next() : redirect(signInPath(target)));

  if (!reference) {
    recordAuthOutcome("anonymous");

    return anonymous();
  }

  // A provider outage (including failed client authentication) is not evidence of revocation.
  const introspect = (accessToken: string) => isActive(accessToken).catch(() => "unavailable" as const);

  let active;
  try {
    const { accessToken } = await manager.authorize(reference);
    active = await introspect(accessToken);
    if (active === false) {
      // #594: another request may have rotated the grant after this one read it, which retires the older token.
      const latest = await manager.authorize(reference);
      active = latest.accessToken === accessToken ? false : await introspect(latest.accessToken);
    }
  } catch (error) {
    if (error instanceof InvalidSessionError) {
      recordAuthOutcome("invalid-session", error);

      return anonymous();
    }
    if (error instanceof SessionRenewalError) {
      recordAuthOutcome("unavailable", error);

      return home ? NextResponse.next() : unavailable();
    }
    throw error;
  }

  if (active === false) {
    recordAuthOutcome("revoked");

    return anonymous();
  }

  recordAuthOutcome(active === "unavailable" ? "unavailable" : "authorized");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(returnToHeader, target);
  const next = () => NextResponse.next({ request: { headers: requestHeaders } });

  if (active === "unavailable") {
    return home ? next() : unavailable();
  }

  return home ? redirect(defaultAuthenticatedPath) : next();
}

export const config = {
  matcher: [
    "/",
    "/overview",
    "/org/:path*",
    "/instance/:path*",
    // Former addresses, which lead to the ones above.
    "/work/:path*",
    "/team/:path*",
    "/access/:path*",
    "/system/:path*",
    "/settings",
  ],
};
