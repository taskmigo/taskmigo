import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync, truncateSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

import { collectorFile, withRedaction } from "./collector-redaction.mjs";
import { collectorStatus, droppedCounts } from "./collector-status.mjs";
import { buildDiagnostics } from "./artifacts.mjs";
import { run } from "./cli.mjs";
import { traceExecution } from "./fixture.mjs";
import { loadTelemetry, logLine, maxTelemetryBytes, spanLine } from "./otlp.mjs";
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
  assert.notEqual(first.traceId, executionIdentity({ runId: "1", testId: "t", job: "other" }).traceId);
  assert.notEqual(first.traceId, executionIdentity({ runId: "1", testId: "t", shard: "2/2" }).traceId);
  assert.notEqual(first.traceId, executionIdentity({ runId: "1", testId: "t", invocation: "another" }).traceId);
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

test("the Collector applies the shared redaction rules", () => {
  const configuration = readFileSync(collectorFile, "utf8");
  assert.equal(withRedaction(configuration), configuration, "Run node diagnostics/collector-redaction.mjs");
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
    for (const file of ["telemetry/traces.playwright.jsonl", "test-index.json", "summary.json", "manifest.json"]) {
      const text = readFileSync(join(dir, file), "utf8");
      for (const secret of secrets) assert.ok(!text.includes(secret), `${file} leaked ${secret}`);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("only a later passing retry in the same invocation counts as recovery", () => {
  const dir = workspace();
  try {
    const t = fakeTest("same", "same test");
    const first = new DiagnosticsReporter({ outputDir: dir, env });
    first.onBegin({ metadata: { diagnosticsInvocationId: "first" } });
    first.onTestEnd(t, fakeResult(0, "failed", "failure"));
    first.onEnd();
    const second = new DiagnosticsReporter({ outputDir: dir, env });
    second.onBegin({ metadata: { diagnosticsInvocationId: "second" } });
    second.onTestEnd(t, fakeResult(0, "passed"));
    second.onEnd();
    assert.equal(buildDiagnostics(dir, { env }).summary.failedExecutions[0].recoveredOnRetry, false);
    const retry = new DiagnosticsReporter({ outputDir: dir, env });
    retry.onBegin({ metadata: { diagnosticsInvocationId: "first" } });
    retry.onTestEnd(t, fakeResult(1, "passed"));
    retry.onEnd();
    assert.equal(buildDiagnostics(dir, { env }).summary.failedExecutions[0].recoveredOnRetry, true);
    const path = join(dir, "test-index.json");
    const index = JSON.parse(readFileSync(path, "utf8"));
    index.executions = index.executions.filter((execution) => execution.invocationId === "first");
    for (const execution of index.executions) delete execution.invocationId;
    writeFileSync(path, JSON.stringify(index));
    assert.equal(buildDiagnostics(dir, { env }).summary.failedExecutions[0].recoveredOnRetry, true);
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

test("a run cancelled before the reporter ends keeps its finished tests and is not complete", () => {
  const dir = workspace();
  try {
    const reporter = new DiagnosticsReporter({ outputDir: dir, env });
    reporter.onBegin({});
    reporter.onTestEnd(fakeTest("done", "finished"), fakeResult(0, "passed"));
    const { capture, counts } = buildDiagnostics(dir, { env }).manifest;
    assert.equal(counts.executions, 1);
    assert.equal(capture.status, "incomplete");
    assert.ok(capture.reasons.includes("the test run did not finish"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a second Playwright call keeps the attempts of the first one in the index", () => {
  const dir = workspace();
  try {
    for (const id of ["smoke", "rest"]) {
      const reporter = new DiagnosticsReporter({ outputDir: dir, env });
      reporter.onBegin({});
      reporter.onTestEnd(fakeTest(id, id), fakeResult(0, "passed"));
      reporter.onEnd();
    }
    const { executions } = JSON.parse(readFileSync(join(dir, "test-index.json"), "utf8"));
    assert.deepEqual(
      executions.map(({ testId }) => testId),
      ["smoke", "rest"],
    );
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
    assert.equal(query("trace", traceId).total, 2);
    assert.equal(query("errors").spans.total, 2);
    assert.equal(timeline.entries.find((e) => e.kind === "log").message, "boom");
    assert.equal(failures[0].evidence.firstErrors[0].error, "NullPointerException");
    assert.equal(query("summary").capture.status, "incomplete");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("rotated Collector chunks contribute to manifest counts and offline trace queries", () => {
  const dir = workspace();
  try {
    const telemetry = join(dir, "telemetry");
    mkdirSync(telemetry);
    const traceId = "a".repeat(32);
    const otherTraceId = "b".repeat(32);
    const span = (id, trace = traceId) =>
      `${spanLine({ resource: { "service.name": "taskmigo-web" }, span: { traceId: trace, spanId: id.repeat(16), name: id, start: 1000, duration: 10 } })}\n`;
    const log = (body) =>
      `${logLine({ resource: { "service.name": "taskmigo-web" }, record: { traceId, time: 1000, severity: "INFO", body } })}\n`;

    writeFileSync(join(telemetry, "traces-2026-12-23T15-53-04.279.jsonl"), span("1") + span("2"));
    writeFileSync(join(telemetry, "traces-2026-12-23T15-54-04.279.jsonl"), span("3") + span("1"));
    writeFileSync(join(telemetry, "traces.jsonl"), span("2") + span("4") + span("1", otherTraceId));
    writeFileSync(join(telemetry, "traces.browser.jsonl"), span("5"));
    writeFileSync(join(telemetry, "traces-unrelated.jsonl"), span("6"));
    writeFileSync(join(telemetry, "logs-2026-12-23T15-53-04.279.jsonl"), log("rotated"));
    writeFileSync(join(telemetry, "logs.jsonl"), log("active"));
    writeFileSync(join(telemetry, "logs.browser.jsonl"), log("browser"));
    writeFileSync(join(telemetry, "logs-unrelated.jsonl"), log("unrelated"));

    const { manifest } = buildDiagnostics(dir, { env });
    assert.equal(manifest.counts.spans, 6);
    assert.equal(manifest.counts.logs, 3);

    let out = "";
    run(["trace", traceId, "--dir", dir], (text) => (out += text));
    const { total, entries } = JSON.parse(out);
    assert.equal(total, 5);
    assert.deepEqual(entries.map(({ name }) => name).sort(), ["1", "2", "3", "4", "5"]);

    const { logs } = loadTelemetry(dir);
    assert.deepEqual(logs.map(({ body }) => body).sort(), ["active", "browser", "rotated"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("oversized rotated Collector chunks are reported as truncated", () => {
  const dir = workspace();
  try {
    const telemetry = join(dir, "telemetry");
    mkdirSync(telemetry);
    const file = "traces-2026-12-23T15-53-04.279.jsonl";
    const path = join(telemetry, file);
    writeFileSync(path, "");
    truncateSync(path, maxTelemetryBytes + 1);
    writeFileSync(join(dir, "collector-status.json"), JSON.stringify({ flushed: true, dropped: {} }));
    writeFileSync(join(dir, "reporter-status.json"), JSON.stringify({ droppedWrites: 0 }));

    const { manifest } = buildDiagnostics(dir, { env });
    assert.notEqual(manifest.capture.status, "complete");
    assert.ok(manifest.capture.reasons.includes(`truncated: ${file}`));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

function fakeContext() {
  const listeners = {};
  const context = {
    listeners,
    scripts: [],
    on: (event, listener) => (listeners[event] = listener),
    setExtraHTTPHeaders: async (headers) => (context.headers = headers),
    addInitScript: async (script, value) => {
      context.scripts.push({ script, value });
      context.initValue = value;
    },
  };
  return context;
}

test("fixture sends one W3C parent with every request and enables RPC tracing without routing", async () => {
  const context = fakeContext();
  const testInfo = { testId: "t1", retry: 1, project: { name: "chromium" }, annotations: [] };
  const result = await traceExecution(context, testInfo, env);
  assert.deepEqual(context.headers, { traceparent: result.traceparent });
  assert.equal(context.initValue.parent, result.traceparent);
  assert.equal(testInfo.annotations[0].description, result.traceId);
});

test("the RPC initialization script writes trace context only to the application origin", async () => {
  const context = fakeContext();
  const testInfo = {
    testId: "origins",
    retry: 0,
    project: { name: "chromium", use: { baseURL: "https://app.example:8443/" } },
    annotations: [],
  };
  const result = await traceExecution(context, testInfo, env);
  const { script, value } = context.scripts.at(-1);
  for (const [origin, expected] of [
    ["https://app.example:8443", true],
    ["https://app.example", false],
    ["https://other.example", false],
    ["null", false],
  ]) {
    const writes = [];
    runInNewContext(`(${script})(${JSON.stringify(value)})`, {
      location: { origin },
      sessionStorage: { setItem: (...args) => writes.push(args) },
    });
    assert.equal(writes.length, expected ? 1 : 0, origin);
    if (expected) assert.equal(JSON.parse(writes[0][1]).traceparent, result.traceparent);
  }
});

test("RPC records become linked SDK, Kernel, Next.js and backend spans, and a hung call stays visible", async () => {
  const dir = workspace();
  try {
    const context = fakeContext();
    const testInfo = { testId: "rpc", retry: 0, project: { name: "chromium" }, annotations: [] };
    const trace = await traceExecution(context, testInfo, { ...env, E2E_DIAGNOSTICS_DIR: dir });
    const [connection, sdk, kernel, hung, next] = ["1", "2", "3", "4", "5"].map((digit) => digit.repeat(16));
    const rpc = (record) =>
      context.listeners.console({
        type: () => "debug",
        text: () =>
          `[rpc] ${JSON.stringify({ traceId: trace.traceId, kind: "request", outcome: "ok", connection: 1, ...record })}`,
      });
    const call = { method: "tickets.get", id: "2" };
    rpc({ realm: "Main", spanId: connection, phase: "open", kind: "notification", time: 1000 });
    rpc({ ...call, realm: "Main", spanId: sdk, parentSpanId: connection, phase: "send", time: 1001 });
    rpc({ ...call, realm: "Kernel", spanId: kernel, parentSpanId: sdk, phase: "receive", time: 1002 });
    rpc({
      ...call,
      realm: "Kernel",
      spanId: kernel,
      parentSpanId: sdk,
      phase: "deadline",
      outcome: "TIMEOUT",
      time: 1090,
    });
    rpc({
      ...call,
      realm: "Kernel",
      spanId: kernel,
      parentSpanId: sdk,
      phase: "settled",
      outcome: "aborted",
      time: 1091,
    });
    rpc({
      ...call,
      realm: "Main",
      spanId: sdk,
      parentSpanId: connection,
      phase: "receive.response",
      kind: "response",
      time: 1092,
    });
    rpc({
      method: "users.list",
      id: "3",
      realm: "Main",
      spanId: hung,
      parentSpanId: connection,
      phase: "send",
      time: 1100,
    });
    context.listeners.console({ type: () => "debug", text: () => "[rpc] {broken" });
    trace.flush();
    writeFileSync(
      join(dir, "telemetry", "traces-2026-12-23T15-53-04.279.jsonl"),
      `${spanLine({ resource: { "service.name": "taskmigo-client" }, span: { traceId: trace.traceId, spanId: next, parentSpanId: trace.spanId, traceState: `taskmigo=${kernel}`, name: "GET /api/bff/[...path]", start: 1003, duration: 5 } })}\n`,
    );

    let out = "";
    run(["trace", trace.traceId, "--dir", dir], (text) => (out += text));
    const { entries } = JSON.parse(out);
    const parentOf = Object.fromEntries(entries.map((span) => [span.spanId, span.parentSpanId]));
    assert.deepEqual(parentOf, {
      [connection]: trace.spanId,
      [sdk]: connection,
      [kernel]: sdk,
      [next]: kernel,
      [hung]: connection,
    });
    const named = (id) => entries.find((span) => span.spanId === id);
    assert.equal(named(kernel).name, "rpc Kernel tickets.get");
    assert.equal(named(kernel).error, "deadline: TIMEOUT");
    assert.equal(named(sdk)["rpc.complete"], true);
    assert.equal(named(hung)["rpc.complete"], false);

    out = "";
    run(["workers", "--dir", dir], (text) => (out += text));
    assert.deepEqual(
      JSON.parse(out).entries.map((span) => span.spanId),
      [connection, kernel, hung],
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("known credential patterns in browser records are redacted and foreign trace IDs are rejected", async () => {
  const dir = workspace();
  try {
    const context = fakeContext();
    const testInfo = { testId: "untrusted", retry: 0, project: { name: "chromium" }, annotations: [] };
    const trace = await traceExecution(context, testInfo, { ...env, E2E_DIAGNOSTICS_DIR: dir });
    const rpc = (record) =>
      context.listeners.console({ type: () => "debug", text: () => `[rpc] ${JSON.stringify(record)}` });
    const record = {
      traceId: trace.traceId,
      spanId: "a".repeat(16),
      parentSpanId: trace.spanId,
      time: 1000,
      kind: "request",
      realm: "Main",
      connection: 1,
      phase: "send",
      outcome: "ok",
      id: "1",
      method: "password=hunter2-password",
    };
    rpc(record);
    rpc({ ...record, traceId: "e".repeat(32), spanId: "b".repeat(16) });
    context.listeners.console({
      type: () => "debug",
      text: () =>
        `[render] ${JSON.stringify({ time: 1000, duration: 1, components: [["password=hunter2-password", 1, 0, 1, {}, ""]] })}`,
    });
    trace.flush();
    const text = readFileSync(join(dir, "telemetry", "traces.browser.jsonl"), "utf8");
    assert.ok(!text.includes("hunter2-password"));
    assert.ok(!text.includes("e".repeat(32)));
    assert.ok(text.includes(trace.traceId));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("malformed render evidence is dropped and cannot fail the test", async () => {
  const dir = workspace();
  try {
    const context = fakeContext();
    const testInfo = { testId: "bad-render", retry: 0, project: { name: "chromium" }, annotations: [] };
    const trace = await traceExecution(context, testInfo, { ...env, E2E_DIAGNOSTICS_DIR: dir });
    context.listeners.console({ type: () => "debug", text: () => '[render] {"time":1,"duration":1,"components":[1]}' });
    assert.doesNotThrow(() => trace.flush());
    const logs = loadTelemetry(dir).logs;
    assert.ok(logs.some((record) => record.attributes["diagnostics.dropped"] === 1));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("failed telemetry writes remain reported after the destination recovers", async () => {
  const dir = workspace();
  try {
    const context = fakeContext();
    const testInfo = { testId: "write-failure", retry: 0, project: { name: "chromium" }, annotations: [] };
    const trace = await traceExecution(context, testInfo, { ...env, E2E_DIAGNOSTICS_DIR: dir });
    writeFileSync(join(dir, "telemetry"), "not a directory");
    context.listeners.console({ type: () => "debug", text: () => '[render] {"time":1,"duration":1,"components":[1]}' });
    assert.doesNotThrow(() => trace.flush());
    rmSync(join(dir, "telemetry"));
    mkdirSync(join(dir, "telemetry"));
    assert.doesNotThrow(() => trace.flush());
    assert.ok(loadTelemetry(dir).logs.some((record) => record.attributes["diagnostics.dropped"] === 1));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("failed browser span writes are counted as dropped evidence", async () => {
  const dir = workspace();
  try {
    const context = fakeContext();
    const testInfo = { testId: "span-write-failure", retry: 0, project: { name: "chromium" }, annotations: [] };
    const trace = await traceExecution(context, testInfo, { ...env, E2E_DIAGNOSTICS_DIR: dir });
    mkdirSync(join(dir, "telemetry"));
    mkdirSync(join(dir, "telemetry", "traces.browser.jsonl"));
    context.listeners.console({
      type: () => "debug",
      text: () =>
        `[rpc] ${JSON.stringify({ traceId: trace.traceId, spanId: "a".repeat(16), time: 1, kind: "request", realm: "Main", connection: 1, phase: "send", outcome: "ok" })}`,
    });
    assert.doesNotThrow(() => trace.flush());
    const logs = readFileSync(join(dir, "telemetry", "logs.browser.jsonl"), "utf8");
    assert.ok(logs.includes("diagnostics.dropped"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the browser record queue has a total byte limit", async () => {
  const dir = workspace();
  try {
    const context = fakeContext();
    const testInfo = { testId: "queue-budget", retry: 0, project: { name: "chromium" }, annotations: [] };
    const trace = await traceExecution(context, testInfo, { ...env, E2E_DIAGNOSTICS_DIR: dir });
    const record = {
      traceId: trace.traceId,
      spanId: "a".repeat(16),
      time: 1,
      kind: "request",
      realm: "Main",
      phase: "send",
      outcome: "ok",
      method: "a".repeat(900_000),
    };
    const text = `[rpc] ${JSON.stringify(record)}`;
    for (let i = 0; i < 6; i++) context.listeners.console({ type: () => "debug", text: () => text });
    trace.flush();
    assert.ok(loadTelemetry(dir).logs.some((record) => record.attributes["diagnostics.dropped"] > 0));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("failed action steps never export the typed value", () => {
  const dir = workspace();
  try {
    const reporter = new DiagnosticsReporter({ outputDir: dir, env });
    reporter.onBegin({});
    const step = (category, title, steps = [], error) => ({
      category,
      title,
      steps,
      error,
      startTime: new Date("2026-01-01T00:00:00Z"),
      duration: 5,
    });
    const failure = { message: "Timeout 5000ms exceeded." };
    const fill = step("pw:api", "Fill \"my private value\" getByLabel('Password')", [], failure);
    reporter.onTestEnd(fakeTest("steps", "signs in"), {
      ...fakeResult(0, "failed", failure.message),
      steps: [step("test.step", "When the user signs in", [step("pw:api", "Click"), fill], failure)],
    });
    const text = readFileSync(join(dir, "telemetry", "traces.playwright.jsonl"), "utf8");
    assert.ok(text.includes("When the user signs in") && text.includes("getByLabel"));
    assert.ok(!text.includes("private value") && !text.includes('"Click"'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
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
    const context = fakeContext();
    const { listeners } = context;
    const testInfo = { testId: "t2", retry: 0, project: { name: "chromium" }, annotations: [] };
    const result = await traceExecution(context, testInfo, { ...env, E2E_DIAGNOSTICS_DIR: dir });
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

test("reporter and worker share an invocation identity while separate Playwright runs do not", () => {
  const dir = workspace();
  try {
    mkdirSync(join(dir, "tests"));
    writeFileSync(join(dir, "package.json"), JSON.stringify({ type: "module" }));
    const playwrightModule = fileURLToPath(new URL("../node_modules/@playwright/test/index.mjs", import.meta.url));
    const fixture = fileURLToPath(new URL("./fixture.mjs", import.meta.url));
    const config = fileURLToPath(new URL("../playwright.config.ts", import.meta.url));
    const reporter = fileURLToPath(new URL("./reporter.mjs", import.meta.url));
    const playwright = fileURLToPath(new URL("../node_modules/.bin/playwright", import.meta.url));
    writeFileSync(
      join(dir, "tests", "identity.spec.ts"),
      `
      import { test } from ${JSON.stringify(playwrightModule)};
      import { writeFileSync } from "node:fs";
      import { traceExecution } from ${JSON.stringify(fixture)};
      test("identity", async ({}, testInfo) => {
        const context = { on() {}, async setExtraHTTPHeaders() {}, async addInitScript() {} };
        const result = await traceExecution(context, testInfo);
        writeFileSync(process.env.WORKER_TRACE_FILE, result.traceId);
      });
    `,
    );
    writeFileSync(
      join(dir, "playwright.config.ts"),
      `
      import config from ${JSON.stringify(config)};
      export default { ...config, testDir: "./tests", reporter: [[${JSON.stringify(reporter)}]], retries: 0 };
    `,
    );
    const traces = [];
    for (let i = 0; i < 2; i++) {
      const out = join(dir, `out-${i}`);
      const workerFile = join(dir, `worker-${i}.txt`);
      const runEnv = { ...process.env, E2E_DIAGNOSTICS: "1", E2E_DIAGNOSTICS_DIR: out, WORKER_TRACE_FILE: workerFile };
      runEnv.E2E_DIAGNOSTICS_INVOCATION_ID = "inherited-value";
      const run = spawnSync(playwright, ["test", "--config", join(dir, "playwright.config.ts")], {
        cwd: dir,
        env: runEnv,
        encoding: "utf8",
      });
      assert.equal(run.status, 0, `${run.stdout}\n${run.stderr}`);
      const index = JSON.parse(readFileSync(join(out, "test-index.json"), "utf8"));
      assert.equal(index.executions.length, 1);
      assert.equal(index.executions[0].traceId, readFileSync(workerFile, "utf8"));
      traces.push(index.executions[0].traceId);
    }
    assert.notEqual(traces[0], traces[1]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
