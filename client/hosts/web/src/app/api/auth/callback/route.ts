import { type NextRequest, NextResponse } from "next/server";

import { getAuth, SessionRenewalError } from "#/internal/server/auth/index.ts";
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
    const { redirectTo, reference } = await manager.completeSignIn(
      new URL(request.url),
      transaction,
      sessions.read(request.cookies),
    );

    recordAuthOutcome("callback-completed");
    const response = NextResponse.redirect(redirectTo);
    sessions.write(response.cookies, reference);
    transactions.clear(response.cookies);

    return response;
  } catch (error) {
    recordAuthOutcome("callback-rejected", error);
    if (error instanceof SessionRenewalError) {
      return NextResponse.json(
        { error: "Authentication temporarily unavailable" },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }
    console.error("OAuth callback validation failed", error);
    const response = NextResponse.json({ error: "Login callback could not be validated" }, { status: 400 });
    transactions.clear(response.cookies);

    return response;
  }
}
