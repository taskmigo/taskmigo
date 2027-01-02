import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { spanLine } from "./otlp.mjs";
import { errorFingerprint, redact, redactString } from "./redact.mjs";
import { childSpanId, ciIdentity, executionIdentity } from "./trace-context.mjs";

/** Action titles quote typed values, for example a password, so quoted text is dropped from them. */
function stepName(step) {
  return redactString(step.category === "pw:api" ? step.title.replace(/"(?:[^"\\]|\\.)*"/g, '"…"') : step.title);
}

/**
 * Playwright reporter that records every test attempt as an OpenTelemetry span in
 * `<outputDir>/telemetry/traces.playwright.jsonl` and an execution-to-trace map in `test-index.json`.
 * Every attempt is a separate execution, so a failed first attempt survives a passing retry.
 * It never throws: diagnostics must not alter the test result.
 */
export default class DiagnosticsReporter {
  constructor(options = {}) {
    this.outputDir = options.outputDir ?? process.env.E2E_DIAGNOSTICS_DIR ?? "diagnostics-output";
    this.env = options.env ?? process.env;
    this.executions = [];
    this.writeFailures = 0;
    this.shard = undefined;
    this.invocation = "local";
  }

  printsToStdio() {
    return false;
  }

  onBegin(config) {
    this.invocation = config.metadata?.diagnosticsInvocationId ?? "local";
    this.shard = config.shard ? `${config.shard.current}/${config.shard.total}` : undefined;
    this.safely(() => mkdirSync(join(this.outputDir, "telemetry"), { recursive: true }));
    // CI calls Playwright twice, smoke scenarios first, and one index holds the attempts of both calls.
    this.safely(() => {
      const index = join(this.outputDir, "test-index.json");
      if (existsSync(index)) this.executions = JSON.parse(readFileSync(index, "utf8")).executions;
    });
  }

  onTestEnd(test, result) {
    this.safely(() => this.record(test, result));
  }

  record(test, result) {
    const ci = ciIdentity(this.env);
    const project = test.parent?.project?.()?.name ?? "";
    const { traceId, spanId, executionId } = executionIdentity({
      runId: ci.runId,
      runAttempt: ci.runAttempt,
      job: ci.job,
      shard: ci.shard,
      invocation: this.invocation,
      testId: test.id,
      retry: result.retry,
      project,
    });
    const firstError = result.errors[0];
    const failure = firstError ? errorFingerprint(firstError.message) : undefined;
    const start = result.startTime.getTime();
    const shard = this.shard ?? ci.shard;
    const attributes = {
      "test.id": test.id,
      "test.title": redactString(test.titlePath().slice(1).filter(Boolean).join(" > ")),
      "test.file": test.location.file.split("/").slice(-3).join("/"),
      "test.project": project,
      "test.retry": result.retry,
      "test.status": result.status,
      "test.expected_status": test.expectedStatus,
      "test.worker_index": result.workerIndex,
      "test.shard": shard,
      "test.execution_id": executionId,
      "ci.run_id": ci.runId,
      "ci.run_attempt": ci.runAttempt,
      "vcs.revision": ci.sha,
      "error.fingerprint": failure?.fingerprint,
      "error.message": failure?.message,
    };
    const stepSpans = this.stepSpans(result.steps, { traceId, parentSpanId: spanId });
    const resource = {
      "service.name": "playwright",
      "service.instance.id": `worker-${result.workerIndex}`,
      "ci.job": ci.job,
    };
    for (const span of [
      {
        traceId,
        spanId,
        name: `test ${attributes["test.title"]}`,
        start,
        duration: result.duration,
        error: failure?.message,
        attributes: redact(attributes),
        events: result.errors.slice(1).map((error) => ({
          name: "exception",
          time: start + result.duration,
          attributes: { "exception.message": errorFingerprint(error.message).message },
        })),
      },
      ...stepSpans,
    ]) {
      appendFileSync(join(this.outputDir, "telemetry", "traces.playwright.jsonl"), `${spanLine({ resource, span })}\n`);
    }
    this.executions.push({
      executionId,
      invocationId: this.invocation,
      testId: test.id,
      title: attributes["test.title"],
      file: attributes["test.file"],
      project,
      retry: result.retry,
      status: result.status,
      expectedStatus: test.expectedStatus,
      workerIndex: result.workerIndex,
      shard,
      traceId,
      spanId,
      startTime: result.startTime.toISOString(),
      durationMs: result.duration,
      errorFingerprint: failure?.fingerprint,
      errorMessage: failure?.message,
      attachments: result.attachments
        .filter((attachment) => attachment.path)
        .map((attachment) => ({ name: attachment.name, path: attachment.path.split("/").slice(-3).join("/") })),
    });
    // A cancelled job never reaches onEnd, and its finished tests are still evidence.
    this.writeIndex();
  }

  /** Test steps and hooks always; browser actions and assertions only when they failed. */
  stepSpans(steps, { traceId, parentSpanId }) {
    return steps.flatMap((step, ordinal) => {
      const kept = step.error || ["test.step", "hook"].includes(step.category);
      const id = childSpanId(parentSpanId, step.title, ordinal);
      const children = this.stepSpans(step.steps ?? [], { traceId, parentSpanId: kept ? id : parentSpanId });
      if (!kept) return children;
      return [
        {
          traceId,
          spanId: id,
          parentSpanId,
          name: stepName(step),
          start: step.startTime.getTime(),
          duration: Math.max(step.duration, 0),
          error: step.error ? errorFingerprint(step.error.message).message : undefined,
          attributes: { "test.step.category": step.category },
        },
        ...children,
      ];
    });
  }

  writeIndex() {
    const path = join(this.outputDir, "test-index.json");
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, `${JSON.stringify({ schemaVersion: 1, executions: this.executions }, null, 2)}\n`);
  }

  onEnd() {
    this.safely(() => this.writeIndex());
    this.safely(() =>
      writeFileSync(
        join(this.outputDir, "reporter-status.json"),
        `${JSON.stringify({ executions: this.executions.length, droppedWrites: this.writeFailures })}\n`,
      ),
    );
    if (this.writeFailures > 0) {
      process.stderr.write(`Diagnostics reporter dropped ${this.writeFailures} writes.\n`);
    }
  }

  safely(action) {
    try {
      action();
    } catch {
      this.writeFailures += 1;
    }
  }
}
