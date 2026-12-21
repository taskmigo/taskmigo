import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { readLogs, readSpans } from "./otlp.mjs";
import { ciIdentity } from "./trace-context.mjs";

export const schemaVersion = 1;
export const maxTelemetryBytes = 64 * 1024 * 1024;

function readJson(path, fallback) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return fallback;
  }
}

function readText(path) {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return "";
  }
}

function listFiles(directory, prefix = "") {
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    return entry.isDirectory() ? listFiles(join(directory, entry.name), relative) : [relative];
  });
}

/** Decides how trustworthy the capture is. Never throws and never reads test results. */
export function captureStatus({ collector, reporter, spans, executions, truncated }) {
  const reasons = [];
  if (!collector) reasons.push("collector status unavailable");
  else {
    if (collector.flushed === false) reasons.push("collector did not flush before teardown");
    if (collector.error) reasons.push(`collector error: ${collector.error}`);
  }
  if (reporter?.droppedWrites > 0) reasons.push(`reporter dropped ${reporter.droppedWrites} writes`);
  if (truncated.length > 0) reasons.push(`truncated: ${truncated.join(", ")}`);
  const dropped = collector?.dropped ?? {};
  for (const [signal, count] of Object.entries(dropped)) {
    if (count > 0) reasons.push(`collector dropped ${count} ${signal}`);
  }
  if (executions.length > 0 && spans.length === 0) reasons.push("no spans were captured");
  const status =
    reasons.length === 0 ? "complete" : spans.length === 0 && executions.length === 0 ? "missing" : "incomplete";
  return { status, reasons, dropped };
}

export function buildDiagnostics(directory, { env = process.env, now = new Date() } = {}) {
  const telemetryDirectory = join(directory, "telemetry");
  const truncated = [];
  const read = (name) => {
    const path = join(telemetryDirectory, name);
    if (existsSync(path) && statSync(path).size > maxTelemetryBytes) truncated.push(name);
    return readText(path).slice(0, maxTelemetryBytes);
  };
  const spans = readSpans(read("traces.jsonl"));
  const logFiles = existsSync(telemetryDirectory)
    ? readdirSync(telemetryDirectory).filter((name) => /^logs.*\.jsonl$/.test(name))
    : [];
  const logs = logFiles.flatMap((name) => readLogs(read(name)));
  const index = readJson(join(directory, "test-index.json"), { executions: [] });
  const executions = index.executions ?? [];
  const status = captureStatus({
    collector: readJson(join(directory, "collector-status.json"), undefined),
    reporter: readJson(join(directory, "reporter-status.json"), undefined),
    spans,
    executions,
    truncated,
  });

  const passedKeys = new Set(
    executions.filter((e) => e.status === e.expectedStatus).map((e) => `${e.project}\u0000${e.testId}`),
  );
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
        recoveredOnRetry: passedKeys.has(`${e.project}\u0000${e.testId}`),
        evidence: {
          spans: related.length,
          services: [...new Set(related.map((span) => span.resource["service.name"]).filter(Boolean))].sort(),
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
