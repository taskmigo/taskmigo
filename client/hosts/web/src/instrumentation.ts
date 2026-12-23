/** Next.js startup hook. Telemetry stays unloaded unless the deployment names an OTLP receiver. */
export async function register() {
  if (process.env["NEXT_RUNTIME"] === "nodejs" && process.env["OTEL_EXPORTER_OTLP_ENDPOINT"]) {
    await import("./instrumentation.node.ts");
  }
}
