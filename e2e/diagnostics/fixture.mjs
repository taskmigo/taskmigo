import { appendFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

import { logLine } from "./otlp.mjs";
import { redactString, sanitizeUrl } from "./redact.mjs";
import { executionIdentity, formatTraceparent, ciIdentity } from "./trace-context.mjs";

/**
 * Propagates the W3C Trace Context of the current test execution to the system under test.
 * Only requests to the E2E origin carry it, so no trace identifiers leak to third parties.
 * A fresh context per test keeps executions from sharing a trace.
 */
export async function propagateTraceContext(context, testInfo, baseUrl, env = process.env) {
  if (!baseUrl) return undefined;
  const ci = ciIdentity(env);
  const { traceId, spanId } = executionIdentity({
    runId: ci.runId,
    runAttempt: ci.runAttempt,
    testId: testInfo.testId,
    retry: testInfo.retry,
    project: testInfo.project.name,
  });
  const traceparent = formatTraceparent({ traceId, spanId });
  const origin = new URL(baseUrl).origin;
  await context.route(`${origin}/**`, (route) =>
    route.continue({ headers: { ...route.request().headers(), traceparent } }),
  );
  recordBrowserLogs(context, { traceId, spanId }, env);
  testInfo.annotations.push({ type: "trace-id", description: traceId });
  return { traceId, spanId, traceparent };
}

/**
 * Records browser console warnings/errors, uncaught page errors, failed requests and HTTP 5xx responses
 * as OTLP log records tied to the test execution. Only metadata is kept: no bodies, no query strings.
 */
export function recordBrowserLogs(context, { traceId, spanId }, env = process.env) {
  const directory = join(env.E2E_DIAGNOSTICS_DIR ?? "diagnostics-output", "telemetry");
  const resource = { "service.name": "browser" };
  const write = (severity, body, attributes = {}) => {
    try {
      mkdirSync(directory, { recursive: true });
      appendFileSync(
        join(directory, "logs.browser.jsonl"),
        `${logLine({ resource, record: { time: Date.now(), traceId, spanId, severity, body: redactString(body), attributes } })}\n`,
      );
    } catch {
      // Diagnostics must never fail a test.
    }
  };
  context.on("console", (message) => {
    const type = message.type();
    if (type === "error" || type === "warning") {
      write(type === "error" ? "ERROR" : "WARN", message.text(), { "log.source": "console" });
    }
  });
  context.on("weberror", (error) =>
    write("ERROR", String(error.error()?.message ?? "page error"), { "log.source": "pageerror" }),
  );
  context.on("requestfailed", (request) =>
    write("ERROR", `request failed: ${request.method()} ${sanitizeUrl(request.url())}`, {
      "http.request.method": request.method(),
      "url.path": sanitizeUrl(request.url()),
      "error.type": request.failure()?.errorText,
    }),
  );
  context.on("response", (response) => {
    if (response.status() < 500) return;
    write("ERROR", `HTTP ${response.status()} ${response.request().method()} ${sanitizeUrl(response.url())}`, {
      "http.response.status_code": response.status(),
      "http.request.method": response.request().method(),
      "url.path": sanitizeUrl(response.url()),
    });
  });
}
