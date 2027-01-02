import { appendFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

import { maxRpcRecords, parseRpcRecord, rpcSpans } from "./browser-trace.mjs";
import { logLine, spanLine } from "./otlp.mjs";
import { installRenderRecorder } from "./react-recorder.mjs";
import { maxRenderRecords, parseRenderRecord, renderSpans } from "./react-trace.mjs";
import { redactString, sanitizeUrl } from "./redact.mjs";
import { ciIdentity, executionIdentity, formatTraceparent } from "./trace-context.mjs";

/**
 * Joins everything the current test execution causes to one trace. Every request of the context carries the
 * W3C parent, including Worker requests and redirects. Extra headers are used instead of a route because
 * routing disables the browser HTTP cache and is bypassed by routes that tests install themselves.
 * Returns a function that writes the collected RPC and React render spans; call it before the context closes.
 */
export async function traceExecution(context, testInfo, env = process.env) {
  const ci = ciIdentity(env);
  const { traceId, spanId } = executionIdentity({
    runId: ci.runId,
    runAttempt: ci.runAttempt,
    job: ci.job,
    shard: ci.shard,
    invocation: testInfo.config?.metadata?.diagnosticsInvocationId ?? "local",
    testId: testInfo.testId,
    retry: testInfo.retry,
    project: testInfo.project.name,
  });
  const traceparent = formatTraceparent({ traceId, spanId });
  const { log, flush } = recordBrowser({ traceId, spanId }, env);

  observe(context, log);
  await context.setExtraHTTPHeaders({ traceparent });
  await context.addInitScript(installRenderRecorder);
  await context.addInitScript((value) => {
    try {
      sessionStorage.setItem("taskmigo.rpc", JSON.stringify({ level: "verbose", traceparent: value }));
    } catch {
      // Opaque origins have no storage and run no application code.
    }
  }, traceparent);
  testInfo.annotations.push({ type: "trace-id", description: traceId });
  return { traceId, spanId, traceparent, flush };
}

function recordBrowser({ traceId, spanId }, env) {
  const directory = join(env.E2E_DIAGNOSTICS_DIR ?? "diagnostics-output", "telemetry");
  const resource = { "service.name": "browser" };
  const records = [];
  const renders = [];
  let dropped = 0;
  let droppedRenders = 0;

  const append = (file, lines) => {
    try {
      mkdirSync(directory, { recursive: true });
      appendFileSync(join(directory, file), lines.map((line) => `${line}\n`).join(""));
    } catch {
      // Diagnostics must never fail a test.
    }
  };
  const write = (severity, body, attributes = {}) =>
    append("logs.browser.jsonl", [
      logLine({
        resource,
        record: { time: Date.now(), traceId, spanId, severity, body: redactString(body), attributes },
      }),
    ]);

  return {
    log: {
      write,
      rpc(text) {
        const record = parseRpcRecord(text);
        if (!record) return;
        if (records.length < maxRpcRecords) records.push(record);
        else dropped += 1;
      },
      render(text) {
        const record = parseRenderRecord(text);
        if (!record) return;
        if (renders.length < maxRenderRecords) renders.push(record);
        else droppedRenders += 1;
      },
    },
    flush() {
      if (dropped > 0) {
        write("WARN", `dropped ${dropped} RPC records`, { "diagnostics.dropped": dropped });
      }
      if (droppedRenders > 0) {
        write("WARN", `dropped ${droppedRenders} render records`, { "diagnostics.dropped": droppedRenders });
      }
      const writeSpans = (scope, spans) => {
        if (spans.length === 0) return;
        append(
          "traces.browser.jsonl",
          spans.map((span) => spanLine({ resource, scope, span })),
        );
      };
      writeSpans("taskmigo.rpc", rpcSpans(records.splice(0), spanId));
      writeSpans("taskmigo.react", renderSpans(renders.splice(0), { traceId, spanId }));
    },
  };
}

/** Keeps metadata only: no bodies and no query strings. */
function observe(context, log) {
  context.on("console", (message) => {
    const type = message.type();
    if (type === "debug") {
      log.rpc(message.text());
      log.render(message.text());
    }
    if (type === "error" || type === "warning") {
      log.write(type === "error" ? "ERROR" : "WARN", message.text(), { "log.source": "console" });
    }
  });
  context.on("weberror", (error) =>
    log.write("ERROR", String(error.error()?.message ?? "page error"), { "log.source": "pageerror" }),
  );
  context.on("requestfailed", (request) => {
    const reason = request.failure()?.errorText;
    // Navigation and cancellation abort requests all the time; keep them, but not as errors.
    const severity = reason === "net::ERR_ABORTED" ? "INFO" : "ERROR";
    log.write(severity, `request failed: ${request.method()} ${sanitizeUrl(request.url())}`, {
      "log.source": "network",
      "http.request.method": request.method(),
      "url.path": sanitizeUrl(request.url()),
      "error.type": reason,
    });
  });
  context.on("response", (response) => {
    if (response.status() < 500) return;
    log.write("ERROR", `HTTP ${response.status()} ${response.request().method()} ${sanitizeUrl(response.url())}`, {
      "log.source": "network",
      "http.response.status_code": response.status(),
      "http.request.method": response.request().method(),
      "url.path": sanitizeUrl(response.url()),
    });
  });
}
