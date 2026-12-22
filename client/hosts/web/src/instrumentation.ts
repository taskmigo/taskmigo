/** Next.js startup hook. Tracing stays unloaded unless the deployment names an OTLP receiver. */
export async function register() {
  if (process.env["NEXT_RUNTIME"] === "nodejs" && process.env["OTEL_EXPORTER_OTLP_ENDPOINT"]) {
    const { startTelemetry } = await import("#/internal/server/telemetry/telemetry.ts");
    startTelemetry();
  }
}
