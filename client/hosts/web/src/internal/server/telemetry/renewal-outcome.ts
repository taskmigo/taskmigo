import "server-only";

import { metrics, trace } from "@opentelemetry/api";
import type { RenewalOutcome } from "@taskmigo/auth";

/** Records how a session renewal ended, without identifying the user, the login or the grant. */
export function recordRenewalOutcome(outcome: RenewalOutcome) {
  metrics
    .getMeter("taskmigo.session")
    .createCounter("taskmigo.session.renewal", {
      description: "Requests that needed a session renewal",
      unit: "{request}",
    })
    .add(1, { outcome });

  trace.getActiveSpan()?.addEvent("taskmigo.session.renewal", { outcome });

  // Waiting requests are ordinary and frequent; the metric and the span event are enough.
  if (outcome !== "joined" && outcome !== "shared") {
    console.info(JSON.stringify({ event: "taskmigo.session.renewal", outcome }));
  }
}
