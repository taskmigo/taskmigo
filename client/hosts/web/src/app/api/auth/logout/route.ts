import { type NextRequest, NextResponse } from "next/server";

import { getAuth, SessionRenewalError } from "#/internal/server/auth/index.ts";

export const runtime = "nodejs";

export async function POST(request: NextRequest): Promise<NextResponse> {
  const { manager, sessions, transactions } = getAuth();

  let redirectTo: URL;
  try {
    redirectTo = await manager.signOut(sessions.read(request.cookies));
  } catch (error) {
    if (error instanceof SessionRenewalError) {
      // Clearing the cookie now would claim a sign-out while the login stays usable on the server.
      return new NextResponse("Sign-out temporarily unavailable. Go back and try again.", {
        status: 503,
        headers: { "Cache-Control": "no-store", "Retry-After": "5" },
      });
    }
    throw error;
  }

  const response = NextResponse.redirect(redirectTo, 303);
  // Match the configured cookie path, including non-root deployments.
  response.cookies.set(sessions.name, "", { ...sessions.attributes, maxAge: 0 });
  transactions.clear(response.cookies);

  return response;
}
