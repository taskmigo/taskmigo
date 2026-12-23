import type { Attributes } from "@opentelemetry/api";
import type { SpanExporter } from "@opentelemetry/sdk-trace";

const queryKeys = new Set(["url.query"]);

/** OAuth codes and state travel in query strings, so none may leave the process. */
export function withoutQueries(attributes: Attributes): Attributes {
  return Object.fromEntries(
    Object.entries(attributes)
      .filter(([key]) => !queryKeys.has(key))
      .map(([key, value]) => [key, typeof value === "string" ? value.replaceAll(/\?\S*/gu, "") : value]),
  );
}

/** Redacts spans before they reach the wrapped exporter; the live span stays untouched. */
export function redacting(exporter: SpanExporter): SpanExporter {
  return {
    export: (spans, done) =>
      exporter.export(
        spans.map((span) =>
          Object.create(span, {
            name: { value: span.name.replaceAll(/\?\S*/gu, "") },
            attributes: { value: withoutQueries(span.attributes) },
          }),
        ),
        done,
      ),
    forceFlush: () => exporter.forceFlush?.() ?? Promise.resolve(),
    shutdown: () => exporter.shutdown(),
  };
}
