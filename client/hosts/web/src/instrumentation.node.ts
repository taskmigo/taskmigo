import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { UndiciInstrumentation } from "@opentelemetry/instrumentation-undici";
import { resourceAttributesEnvDetector, serviceNameEnvDetector } from "@opentelemetry/resources";
import { NodeSDK } from "@opentelemetry/sdk-node";
import { redacting } from "#/internal/server/telemetry/redaction.ts";

// Follows https://nextjs.org/docs/app/guides/open-telemetry. The OTEL_* variables configure everything not set here.
const sdk = new NodeSDK({
  // The default detectors would also export the command line, user and host of the process.
  resourceDetectors: [resourceAttributesEnvDetector, serviceNameEnvDetector],
  traceExporter: redacting(new OTLPTraceExporter()),
  logRecordProcessors: [],
  // Passes the trace on to the backend with every fetch.
  instrumentations: [new UndiciInstrumentation()],
});

sdk.start();
