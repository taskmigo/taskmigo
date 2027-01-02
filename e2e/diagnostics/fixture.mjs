import { appendFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

import { maxRpcRecords, parseRpcRecord, rpcSpans } from "./browser-trace.mjs";
import { logLine, spanLine } from "./otlp.mjs";
import { installRenderRecorder } from "./react-recorder.mjs";
import { maxRenderRecords, parseRenderRecord, renderSpans } from "./react-trace.mjs";
import { redactString, redactStrings, sanitizeUrl } from "./redact.mjs";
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
  let appOrigin;
  try {
    const url = new URL(testInfo.project.use?.baseURL ?? env.E2E_BASE_URL);
    if (url.protocol === "http:" || url.protocol === "https:") appOrigin = url.origin;
  } catch {
    // An unavailable or invalid application URL must not enable tracing on unknown origins.
  }
  await context.addInitScript(
    ({ parent, origin }) => {
      if (!origin || location.origin !== origin) return;
      try {
        sessionStorage.setItem("taskmigo.rpc", JSON.stringify({ level: "verbose", traceparent: parent }));
      } catch {
        // Storage can be unavailable even for a valid application origin.
      }
    },
    { parent: traceparent, origin: appOrigin },
  );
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
  let droppedLogs = 0;
  let queuedBytes = 0;
  const maxQueuedBytes = 4 * 1024 * 1024;

  const append = (file, lines) => {
    try {
      mkdirSync(directory, { recursive: true });
      appendFileSync(join(directory, file), lines.map((line) => `${line}\n`).join(""));
      return true;
    } catch {
      // Diagnostics must never fail a test.
      return false;
    }
  };
  const writeLog = (severity, body, attributes = {}) =>
    append("logs.browser.jsonl", [
      logLine({
        resource,
        record: { time: Date.now(), traceId, spanId, severity, body: redactString(body), attributes },
      }),
    ]);
  const write = (severity, body, attributes = {}) => {
    if (writeLog(severity, body, attributes)) return true;
    droppedLogs += 1;
    return false;
  };

  return {
    log: {
      write,
      rpc(text) {
        if (!text.startsWith("[rpc] ")) return;
        const bytes = Buffer.byteLength(text);
        const record = bytes <= 1_000_000 && queuedBytes + bytes <= maxQueuedBytes ? parseRpcRecord(text) : undefined;
        if (!record || record.traceId !== traceId) {
          dropped += 1;
          return;
        }
        if (records.length < maxRpcRecords) {
          records.push(record);
          queuedBytes += bytes;
        } else dropped += 1;
      },
      render(text) {
        if (!text.startsWith("[render] ")) return;
        const bytes = Buffer.byteLength(text);
        const record =
          bytes <= 1_000_000 && queuedBytes + bytes <= maxQueuedBytes ? parseRenderRecord(text) : undefined;
        if (!record) {
          droppedRenders += 1;
          return;
        }
        if (renders.length < maxRenderRecords) {
          renders.push(record);
          queuedBytes += bytes;
        } else droppedRenders += 1;
      },
    },
    flush() {
      const writeSpans = (scope, spans) => {
        if (spans.length === 0) return true;
        return append(
          "traces.browser.jsonl",
          spans.map((span) => spanLine({ resource, scope, span })),
        );
      };
      const rpc = records.splice(0);
      const render = renders.splice(0);
      queuedBytes = 0;
      try {
        if (!writeSpans("taskmigo.rpc", rpcSpans(rpc, spanId).map(redactStrings))) dropped += rpc.length;
      } catch {
        dropped += rpc.length;
      }
      try {
        const sanitized = render.map((record) => ({
          ...record,
          components: record.components.map(([name, count, parentOnly, time, reasons, parent]) => [
            redactString(name),
            count,
            parentOnly,
            time,
            Object.fromEntries(Object.entries(reasons).map(([reason, count]) => [redactString(reason), count])),
            redactString(parent),
          ]),
        }));
        if (!writeSpans("taskmigo.react", renderSpans(sanitized, { traceId, spanId }))) droppedRenders += render.length;
      } catch {
        droppedRenders += render.length;
      }
      if (dropped > 0) {
        if (writeLog("WARN", `dropped ${dropped} RPC records`, { "diagnostics.dropped": dropped })) dropped = 0;
      }
      if (droppedRenders > 0) {
        if (writeLog("WARN", `dropped ${droppedRenders} render records`, { "diagnostics.dropped": droppedRenders }))
          droppedRenders = 0;
      }
      if (
        droppedLogs > 0 &&
        writeLog("WARN", `dropped ${droppedLogs} browser logs`, { "diagnostics.dropped": droppedLogs })
      ) {
        droppedLogs = 0;
      }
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
