import { context, propagation, trace, type Attributes } from "@opentelemetry/api";
import { AsyncLocalStorageContextManager } from "@opentelemetry/context-async-hooks";
import { W3CTraceContextPropagator } from "@opentelemetry/core";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { registerInstrumentations } from "@opentelemetry/instrumentation";
import { UndiciInstrumentation } from "@opentelemetry/instrumentation-undici";
import { detectResources, resourceAttributesEnvDetector, serviceNameEnvDetector } from "@opentelemetry/resources";
import { BatchSpanProcessor, type SpanExporter, TracerProvider } from "@opentelemetry/sdk-trace";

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

/** Exports Next.js request, proxy and render spans plus outgoing fetches, joined by W3C Trace Context. */
export function startTelemetry() {
  context.setGlobalContextManager(new AsyncLocalStorageContextManager());
  propagation.setGlobalPropagator(new W3CTraceContextPropagator());

  const provider = new TracerProvider({
    resource: detectResources({ detectors: [resourceAttributesEnvDetector, serviceNameEnvDetector] }),
    spanProcessors: [
      new BatchSpanProcessor({ exporter: redacting(new OTLPTraceExporter()), scheduledDelayMillis: 1000 }),
    ],
  });

  trace.setGlobalTracerProvider(provider);
  registerInstrumentations({ tracerProvider: provider, instrumentations: [new UndiciInstrumentation()] });
}
