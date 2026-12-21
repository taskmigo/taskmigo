import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { collectorStatus, droppedCounts } from "./collector-status.mjs";
import { buildDiagnostics } from "./artifacts.mjs";
import { run } from "./cli.mjs";
import { propagateTraceContext } from "./fixture.mjs";
import { spanLine } from "./otlp.mjs";
import { errorFingerprint, redact, redactString, sanitizeUrl } from "./redact.mjs";
import DiagnosticsReporter from "./reporter.mjs";
import { executionIdentity, formatTraceparent, parseTraceparent } from "./trace-context.mjs";

const env = { GITHUB_RUN_ID: "42", GITHUB_RUN_ATTEMPT: "2", GITHUB_SHA: "abc123", GITHUB_JOB: "integration" };
const secrets = [
  "hunter2-password",
  "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl",
  "oauth-code-123",
  "Bearer abcdefgh12345",
];

function workspace() {
  return mkdtempSync(join(tmpdir(), "diag-"));
}

function fakeTest(id, title) {
  return {
    id,
    expectedStatus: "passed",
    location: { file: "/repo/e2e/tests/ticket/create.spec.ts" },
    titlePath: () => ["", "chromium", title],
    parent: { project: () => ({ name: "chromium" }) },
  };
}

function fakeResult(retry, status, message) {
  return {
    retry,
    status,
    workerIndex: 0,
    startTime: new Date("2026-01-01T00:00:00Z"),
    duration: 120,
    errors: message ? [{ message }] : [],
    steps: [],
    attachments: [{ name: "trace", path: "/repo/e2e/test-results/a/trace.zip" }],
  };
}

test("execution identity is deterministic per attempt and distinct across retries and runs", () => {
  const first = executionIdentity({ runId: "1", testId: "t", retry: 0 });
  assert.deepEqual(first, executionIdentity({ runId: "1", testId: "t", retry: 0 }));
  assert.notEqual(first.traceId, executionIdentity({ runId: "1", testId: "t", retry: 1 }).traceId);
  assert.notEqual(first.traceId, executionIdentity({ runId: "2", testId: "t", retry: 0 }).traceId);
  assert.deepEqual(parseTraceparent(formatTraceparent(first)), {
    traceId: first.traceId,
    spanId: first.spanId,
    sampled: true,
  });
  assert.equal(parseTraceparent("00-" + "0".repeat(32) + "-" + "1".repeat(16) + "-01"), undefined);
});

test("redaction removes credentials, query strings and sensitive keys", () => {
  assert.equal(sanitizeUrl("http://x/cb?code=oauth-code-123&state=s"), "http://x/cb");
  const redactedValue = JSON.stringify(
    redact({
      authorization: "Bearer abcdefgh12345",
      cookie: "taskmigo_session=x",
      message: `login failed password=hunter2-password ${secrets[1]} at http://x/cb?code=oauth-code-123`,
      nested: { body: { title: "private ticket" }, ok: 1 },
    }),
  );
  for (const secret of [...secrets, "private ticket"]) assert.ok(!redactedValue.includes(secret), secret);
  assert.equal(redactString("x".repeat(5000)).length < 2100, true);
  assert.equal(
    errorFingerprint("Timeout 5000ms at 0xdeadbeef").fingerprint,
    errorFingerprint("Timeout 30ms at 0xcafebabe").fingerprint,
  );
});

test("reporter keeps the failed first attempt when the retry passes and never leaks secrets", () => {
  const dir = workspace();
  try {
    const reporter = new DiagnosticsReporter({ outputDir: dir, env });
    reporter.onBegin({ shard: { current: 1, total: 2 } });
    const t = fakeTest("abc", "creates a ticket");
    reporter.onTestEnd(t, fakeResult(0, "failed", `Expected 200 password=hunter2-password code=oauth-code-123`));
    reporter.onTestEnd(t, fakeResult(1, "passed"));
    reporter.onEnd();

    const { summary, manifest } = buildDiagnostics(dir, { env, now: new Date("2026-01-01T00:01:00Z") });
    assert.equal(summary.failedExecutions.length, 1);
    assert.equal(summary.failedExecutions[0].retry, 0);
    assert.equal(summary.failedExecutions[0].recoveredOnRetry, true);
    assert.equal(summary.failedExecutions[0].evidence.spans, 1);
    assert.equal(manifest.runAttempt, "2");
    assert.equal(manifest.sha, "abc123");
    assert.equal(manifest.counts.executions, 2);
    for (const file of ["telemetry/traces.jsonl", "test-index.json", "summary.json", "manifest.json"]) {
      const text = readFileSync(join(dir, file), "utf8");
      for (const secret of secrets) assert.ok(!text.includes(secret), `${file} leaked ${secret}`);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("capture status exposes collector failure, drops and missing telemetry without throwing", () => {
  const dir = workspace();
  try {
    assert.equal(buildDiagnostics(dir, { env }).manifest.capture.status, "missing");
    writeFileSync(
      join(dir, "collector-status.json"),
      JSON.stringify({ flushed: false, dropped: { spans: 3 }, error: "oom" }),
    );
    mkdirSync(join(dir, "telemetry"), { recursive: true });
    writeFileSync(
      join(dir, "test-index.json"),
      JSON.stringify({ executions: [{ testId: "t", status: "passed", expectedStatus: "passed" }] }),
    );
    const { capture } = buildDiagnostics(dir, { env }).manifest;
    assert.equal(capture.status, "incomplete");
    assert.ok(capture.reasons.some((reason) => reason.includes("did not flush")));
    assert.ok(capture.reasons.some((reason) => reason.includes("dropped 3 spans")));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("offline CLI joins the test execution with backend spans and logs of the same trace", () => {
  const dir = workspace();
  try {
    const reporter = new DiagnosticsReporter({ outputDir: dir, env });
    reporter.onBegin({});
    const t = fakeTest("xyz", "opens a ticket");
    reporter.onTestEnd(t, fakeResult(0, "failed", "Backend returned 500"));
    reporter.onEnd();
    const { traceId, spanId } = JSON.parse(readFileSync(join(dir, "test-index.json"), "utf8")).executions[0];
    const other = executionIdentity({ runId: "42", runAttempt: "2", testId: "other", project: "chromium" });
    const backend = (id, parent, name, error) =>
      `${spanLine({ resource: { "service.name": "taskmigo-web", "k8s.pod.name": "web-1" }, span: { traceId: id, spanId: "b".repeat(16), parentSpanId: parent, name, start: 5000, duration: 10, error } })}\n`;
    writeFileSync(
      join(dir, "telemetry", "traces.jsonl"),
      readFileSync(join(dir, "telemetry", "traces.jsonl"), "utf8") +
        backend(traceId, spanId, "GET /api/v0/tickets", "NullPointerException") +
        backend(other.traceId, other.spanId, "GET /api/v0/groups"),
    );
    writeFileSync(
      join(dir, "telemetry", "logs.jsonl"),
      `${JSON.stringify({ resourceLogs: [{ resource: { attributes: [] }, scopeLogs: [{ logRecords: [{ traceId, timeUnixNano: "5000000000", severityText: "ERROR", body: { stringValue: "boom" } }] }] }] })}\n`,
    );
    buildDiagnostics(dir, { env });

    const query = (...args) => {
      let out = "";
      run([...args, "--dir", dir], (text) => (out += text));
      return JSON.parse(out);
    };
    const failures = query("failures");
    assert.equal(failures[0].evidence.services.join(), "playwright,taskmigo-web");
    const timeline = query("timeline", failures[0].executionId);
    assert.equal(timeline.entries.filter((e) => e.kind === "span").length, 2);
    assert.equal(timeline.entries.filter((e) => e.kind === "log").length, 1);
    assert.equal(query("trace", traceId).length, 2);
    assert.equal(query("errors").spans.length, 2);
    assert.equal(query("summary").capture.status, "incomplete");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("browser fixture propagates traceparent only to the E2E origin", async () => {
  let pattern;
  let handler;
  const context = { route: async (p, h) => ((pattern = p), (handler = h)), on: () => {} };
  const testInfo = { testId: "t1", retry: 1, project: { name: "chromium" }, annotations: [] };
  const result = await propagateTraceContext(context, testInfo, "http://taskmigo.internal.com/app", env);
  assert.equal(pattern, "http://taskmigo.internal.com/**");
  let sent;
  handler({ request: () => ({ headers: () => ({ accept: "x" }) }), continue: (options) => (sent = options) });
  assert.equal(sent.headers.traceparent, result.traceparent);
  assert.equal(testInfo.annotations[0].description, result.traceId);
  assert.equal(await propagateTraceContext(context, testInfo, undefined, env), undefined);
});

test("collector status sums refusals per signal and reports unavailable metrics as an error", () => {
  const text = [
    "# HELP x",
    'otelcol_processor_refused_spans_total{processor="memory_limiter"} 4',
    'otelcol_exporter_send_failed_spans_total{exporter="file/traces"} 2',
    "otelcol_processor_refused_log_records_total 7",
    "otelcol_exporter_sent_spans_total 900",
  ].join("\n");
  assert.deepEqual(droppedCounts(text), { spans: 6, logs: 7, metrics: 0 });
  assert.deepEqual(collectorStatus({ metricsText: text, flushed: true }).dropped, { spans: 6, logs: 7, metrics: 0 });
  const missing = collectorStatus({ metricsText: undefined, flushed: false });
  assert.equal(missing.flushed, false);
  assert.match(missing.error, /unavailable/);
});

test("collector-status command writes a status file that the manifest reports", () => {
  const dir = workspace();
  try {
    writeFileSync(join(dir, "collector-metrics.prom"), "otelcol_processor_refused_spans_total 3\n");
    run(["collector-status", "--dir", dir, "--flushed", "true"], () => {});
    const { capture } = buildDiagnostics(dir, { env }).manifest;
    assert.equal(capture.dropped.spans, 3);
    assert.ok(capture.reasons.some((reason) => reason.includes("dropped 3 spans")));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("browser console errors, 5xx responses and page errors become redacted log records of the execution", async () => {
  const dir = workspace();
  try {
    const listeners = {};
    const context = { route: async () => {}, on: (event, listener) => (listeners[event] = listener) };
    const testInfo = { testId: "t2", retry: 0, project: { name: "chromium" }, annotations: [] };
    const result = await propagateTraceContext(context, testInfo, "http://app.test", {
      ...env,
      E2E_DIAGNOSTICS_DIR: dir,
    });
    listeners.console({ type: () => "error", text: () => "failed with password=hunter2-password" });
    listeners.console({ type: () => "log", text: () => "ignored" });
    listeners.response({
      status: () => 503,
      url: () => "http://app.test/api/x?code=oauth-code-123",
      request: () => ({ method: () => "GET" }),
    });
    listeners.response({
      status: () => 200,
      url: () => "http://app.test/ok",
      request: () => ({ method: () => "GET" }),
    });
    listeners.weberror({ error: () => new Error("boom") });
    writeFileSync(join(dir, "test-index.json"), JSON.stringify({ executions: [] }));
    const text = readFileSync(join(dir, "telemetry", "logs.browser.jsonl"), "utf8");
    assert.equal(text.trim().split("\n").length, 3);
    for (const secret of secrets) assert.ok(!text.includes(secret), secret);
    assert.ok(text.includes(result.traceId));
    const { manifest } = buildDiagnostics(dir, { env });
    assert.equal(manifest.counts.logs, 3);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("reporter works with the installed Playwright reporter API", () => {
  const dir = workspace();
  try {
    mkdirSync(join(dir, "tests"));
    writeFileSync(
      join(dir, "tests", "sample.spec.ts"),
      'import { test, expect } from "@playwright/test";\ntest("passes", () => { expect(1).toBe(1); });\ntest("fails", () => { expect(1).toBe(2); });\n',
    );
    const reporter = fileURLToPath(new URL("./reporter.mjs", import.meta.url));
    writeFileSync(
      join(dir, "playwright.config.mjs"),
      `export default { testDir: "./tests", projects: [{ name: "chromium" }], reporter: [[${JSON.stringify(reporter)}, { outputDir: ${JSON.stringify(join(dir, "out"))} }]] };\n`,
    );
    const playwright = fileURLToPath(new URL("../node_modules/.bin/playwright", import.meta.url));
    spawnSync(playwright, ["test", "--config", join(dir, "playwright.config.mjs")], { cwd: dir, encoding: "utf8" });

    assert.deepEqual(JSON.parse(readFileSync(join(dir, "out", "reporter-status.json"), "utf8")), {
      executions: 2,
      droppedWrites: 0,
    });
    const { executions } = JSON.parse(readFileSync(join(dir, "out", "test-index.json"), "utf8"));
    const failed = executions.find((execution) => execution.status === "failed");
    assert.equal(failed.project, "chromium");
    assert.match(failed.title, /^chromium > sample\.spec\.ts > fails$/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
