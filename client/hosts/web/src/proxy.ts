import { type NextRequest, NextResponse } from "next/server";

import { returnToHeader } from "#/internal/shared/auth-navigation.ts";

// Supply navigation context to the authenticated server layout, never authorization state.
export function proxy(request: NextRequest) {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(returnToHeader, request.nextUrl.pathname + request.nextUrl.search);

  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: ["/overview", "/work/:path*", "/team/:path*", "/access/:path*", "/system/:path*", "/settings", "/account"],
};
