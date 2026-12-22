import { type NextRequest, NextResponse } from "next/server";

import { getAuth } from "#/internal/server/auth/index.ts";
import { recordAuthOutcome } from "#/internal/server/telemetry/auth-outcome.ts";

export const runtime = "nodejs";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const headers = request.headers;
  if (
    headers.get("purpose")?.toLowerCase().includes("prefetch") ||
    headers.get("sec-purpose")?.toLowerCase().includes("prefetch")
  ) {
    return new NextResponse(undefined, { status: 204, headers: { "Cache-Control": "no-store" } });
  }

  const { manager, returnToParameter, transactions } = getAuth();

  try {
    const { redirectTo, transaction } = await manager.beginSignIn(request.nextUrl.searchParams.get(returnToParameter));
    recordAuthOutcome("sign-in-started");
    const response = NextResponse.redirect(redirectTo);
    response.headers.set("Cache-Control", "no-store");
    transactions.write(response.cookies, transaction);

    return response;
  } catch (error) {
    recordAuthOutcome("sign-in-failed", error);

    return NextResponse.json({ error: "Browser authentication is not configured correctly" }, { status: 500 });
  }
}
