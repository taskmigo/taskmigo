import { InvalidSessionError, SessionRenewalError } from "#/internal/server/auth/index.ts";
import { type NextRequest, NextResponse } from "next/server";

import { getAuth } from "#/internal/server/auth/index.ts";

export const runtime = "nodejs";

function noStore(response: NextResponse): NextResponse {
  response.headers.set("Cache-Control", "no-store");

  return response;
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const { manager, sessions } = getAuth();
  const session = sessions.read(request.cookies);
  if (!session) {
    return noStore(NextResponse.json({ authenticated: false }));
  }

  try {
    const current = await manager.renew(session);
    const response = noStore(NextResponse.json({ authenticated: true, user: current.user }));
    if (current !== session) {
      sessions.renew(response.cookies, request.cookies, current);
    }

    return response;
  } catch (error) {
    if (error instanceof InvalidSessionError) {
      const response = noStore(NextResponse.json({ authenticated: false }));
      sessions.clear(response.cookies);

      return response;
    }
    if (error instanceof SessionRenewalError) {
      return noStore(NextResponse.json({ error: "Authentication temporarily unavailable" }, { status: 503 }));
    }
    throw error;
  }
}
