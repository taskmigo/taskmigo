import { type NextRequest, NextResponse } from "next/server";

import { getAuth } from "#/internal/server/auth/index.ts";
import { recordAuthOutcome } from "#/internal/server/telemetry/auth-outcome.ts";

export const runtime = "nodejs";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const { manager, sessions, transactions } = getAuth();
  const transaction = transactions.read(request.cookies);

  if (!transaction) {
    recordAuthOutcome("transaction-missing");
    const response = NextResponse.json({ error: "Login transaction is missing or expired" }, { status: 400 });
    transactions.clear(response.cookies);

    return response;
  }

  try {
    const { redirectTo, session } = await manager.completeSignIn(new URL(request.url), transaction);
    recordAuthOutcome("callback-completed");
    const response = NextResponse.redirect(redirectTo);
    sessions.write(response.cookies, session);
    transactions.clear(response.cookies);

    return response;
  } catch (error) {
    recordAuthOutcome("callback-rejected", error);
    console.error("OAuth callback validation failed", error);
    const response = NextResponse.json({ error: "Login callback could not be validated" }, { status: 400 });
    transactions.clear(response.cookies);

    return response;
  }
}
