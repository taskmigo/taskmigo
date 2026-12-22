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
  const reference = sessions.read(request.cookies);
  if (!reference) {
    return noStore(NextResponse.json({ authenticated: false }));
  }

  try {
    const { user } = await manager.renew(reference);

    return noStore(NextResponse.json({ authenticated: true, user }));
  } catch (error) {
    if (error instanceof InvalidSessionError) {
      return noStore(NextResponse.json({ authenticated: false }));
    }
    if (error instanceof SessionRenewalError) {
      return noStore(NextResponse.json({ error: "Authentication temporarily unavailable" }, { status: 503 }));
    }
    throw error;
  }
}
