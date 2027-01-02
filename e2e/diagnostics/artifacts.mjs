import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { loadTelemetry } from "./otlp.mjs";
import { ciIdentity } from "./trace-context.mjs";

export const schemaVersion = 1;

function readJson(path, fallback) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return fallback;
  }
}

function listFiles(directory, prefix = "") {
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    return entry.isDirectory() ? listFiles(join(directory, entry.name), relative) : [relative];
  });
}

/** Every full E2E run reaches these; a silent one means broken instrumentation, not a quiet test. */
const expectedServices = ["playwright", "browser", "taskmigo-client", "taskmigo-web"];

/** Decides how trustworthy the capture is. Never throws and never reads test results. */
export function captureStatus({ collector, reporter, spans, logs = [], executions, truncated }) {
  const reasons = [];
  if (!collector) reasons.push("collector status unavailable");
  else {
    if (collector.flushed === false) reasons.push("collector did not flush before teardown");
    if (collector.error) reasons.push(`collector error: ${collector.error}`);
  }
  if (!reporter && spans.length > 0) reasons.push("the test run did not finish");
  if (reporter?.droppedWrites > 0) reasons.push(`reporter dropped ${reporter.droppedWrites} writes`);
  const browserDropped = logs.reduce((sum, record) => sum + (record.attributes["diagnostics.dropped"] ?? 0), 0);
  if (browserDropped > 0) reasons.push(`browser fixture dropped ${browserDropped} records`);
  if (truncated.length > 0) reasons.push(`truncated: ${truncated.join(", ")}`);
  const dropped = collector?.dropped ?? {};
  for (const [signal, count] of Object.entries(dropped)) {
    if (count > 0) reasons.push(`collector dropped ${count} ${signal}`);
  }
  if (executions.length > 0) {
    const captured = new Set(spans.map((span) => span.resource["service.name"]));
    for (const service of expectedServices) {
      if (!captured.has(service)) reasons.push(`no spans from ${service}`);
    }
  }
  const status =
    reasons.length === 0 ? "complete" : spans.length === 0 && executions.length === 0 ? "missing" : "incomplete";
  return { status, reasons, dropped };
}

export function buildDiagnostics(directory, { env = process.env, now = new Date() } = {}) {
  const { spans, logs, truncated } = loadTelemetry(directory);
  const index = readJson(join(directory, "test-index.json"), { executions: [] });
  const executions = index.executions ?? [];
  const status = captureStatus({
    collector: readJson(join(directory, "collector-status.json"), undefined),
    reporter: readJson(join(directory, "reporter-status.json"), undefined),
    spans,
    logs,
    executions,
    truncated,
  });

  const retryKey = (e) => JSON.stringify([e.project, e.testId, e.invocationId ?? null]);
  const passingRetries = new Map();
  for (const execution of executions) {
    if (execution.status !== execution.expectedStatus) continue;
    const key = retryKey(execution);
    passingRetries.set(key, Math.max(passingRetries.get(key) ?? -1, execution.retry ?? 0));
  }
  const failed = executions
    .filter((e) => e.status !== e.expectedStatus && e.status !== "skipped")
    .map((e) => {
      const related = spans.filter((span) => span.traceId === e.traceId);
      return {
        executionId: e.executionId,
        title: e.title,
        file: e.file,
        project: e.project,
        retry: e.retry,
        status: e.status,
        shard: e.shard,
        traceId: e.traceId,
        errorFingerprint: e.errorFingerprint,
        errorMessage: e.errorMessage,
        recoveredOnRetry: (passingRetries.get(retryKey(e)) ?? -1) > (e.retry ?? 0),
        evidence: {
          spans: related.length,
          services: [...new Set(related.map((span) => span.resource["service.name"]).filter(Boolean))].sort(),
          firstErrors: related
            .filter((span) => span.error !== undefined && span.resource["service.name"] !== "playwright")
            .sort((a, b) => a.start - b.start)
            .slice(0, 5)
            .map((span) => ({
              service: span.resource["service.name"],
              pod: span.resource["k8s.pod.name"],
              name: span.name,
              spanId: span.spanId,
              error: span.error,
            })),
          logRecords: logs.filter((record) => record.traceId === e.traceId).length,
          attachments: e.attachments ?? [],
        },
      };
    });
  const fingerprints = Object.values(
    Object.groupBy(
      failed.filter((f) => f.errorFingerprint),
      (f) => f.errorFingerprint,
    ),
  ).map((group) => ({
    fingerprint: group[0].errorFingerprint,
    message: group[0].errorMessage,
    executions: group.map((f) => f.executionId),
  }));

  const ci = ciIdentity(env);
  const manifest = {
    schemaVersion,
    generatedAt: now.toISOString(),
    sha: ci.sha,
    runId: ci.runId,
    runAttempt: ci.runAttempt,
    job: ci.job,
    shard: ci.shard,
    capture: status,
    counts: { executions: executions.length, failedExecutions: failed.length, spans: spans.length, logs: logs.length },
    files: listFiles(directory)
      .filter((file) => !["manifest.json", "summary.json"].includes(file))
      .map((file) => ({ path: file, bytes: statSync(join(directory, file)).size })),
  };
  const summary = {
    schemaVersion,
    captureStatus: status.status,
    failedExecutions: failed,
    errorFingerprints: fingerprints,
    note: "Evidence pointers only. Inspect the referenced traces before asserting a root cause.",
  };
  mkdirSync(directory, { recursive: true });
  writeFileSync(join(directory, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  writeFileSync(join(directory, "summary.json"), `${JSON.stringify(summary, null, 2)}\n`);
  return { manifest, summary };
}
