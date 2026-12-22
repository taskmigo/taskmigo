import "server-only";

import { trace } from "@opentelemetry/api";

type AuthOutcome =
  | "anonymous"
  | "authorized"
  | "callback-completed"
  | "callback-rejected"
  | "invalid-session"
  | "revoked"
  | "sign-in-failed"
  | "sign-in-started"
  | "transaction-missing"
  | "unavailable";

/** Names an authentication decision on the active span. Without telemetry this does nothing. */
export function recordAuthOutcome(outcome: AuthOutcome, error?: unknown) {
  trace.getActiveSpan()?.addEvent("taskmigo.auth", {
    "taskmigo.auth.outcome": outcome,
    // The class is enough to classify a failure; messages can quote provider responses.
    ...(error instanceof Error ? { "error.type": error.name } : {}),
  });
}
