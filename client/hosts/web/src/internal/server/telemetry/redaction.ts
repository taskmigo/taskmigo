import type { Attributes } from "@opentelemetry/api";
import type { SpanExporter } from "@opentelemetry/sdk-trace";
import { isRemovedFromTelemetry, redactTelemetryField, redactTelemetryText } from "@taskmigo/foundation/node/redaction";

function redactAttributes(attributes: Attributes) {
  return Object.fromEntries(
    Object.entries(attributes)
      .filter(([key]) => !isRemovedFromTelemetry(key))
      .map(([key, value]) => [key, redactTelemetryField(key, value)]),
  ) as Attributes;
}

/** Redacts spans before they reach the wrapped exporter; the live span stays untouched. */
export function redacting(exporter: SpanExporter): SpanExporter {
  return {
    export: (spans, done) =>
      exporter.export(
        spans.map((span) =>
          Object.create(span, {
            name: { value: redactTelemetryText(span.name) },
            attributes: { value: redactAttributes(span.attributes) },
          }),
        ),
        done,
      ),
    forceFlush: () => exporter.forceFlush?.() ?? Promise.resolve(),
    shutdown: () => exporter.shutdown(),
  };
}
