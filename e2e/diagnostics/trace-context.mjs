import { createHash } from "node:crypto";

const traceparentPattern = /^00-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})$/;

function digest(parts) {
  return createHash("sha256").update(parts.join("\u0000")).digest("hex");
}

/**
 * Identity of one test execution (one attempt of one test in one project). The reporter and the
 * browser fixture run in different processes, so both derive the identity from the same inputs.
 */
export function executionIdentity({
  runId = "local",
  runAttempt = "1",
  job = "local",
  shard = "1/1",
  invocation = "local",
  testId,
  retry = 0,
  project = "",
}) {
  if (!testId) throw new Error("testId is required to derive an execution identity.");
  const seed = [runId, runAttempt, job, shard, invocation, project, testId, String(retry)];
  const traceId = digest(["trace", ...seed]).slice(0, 32);
  const spanId = digest(["span", ...seed]).slice(0, 16);
  return { traceId, spanId, executionId: digest(["execution", ...seed]).slice(0, 16) };
}

export function formatTraceparent({ traceId, spanId, sampled = true }) {
  return `00-${traceId}-${spanId}-${sampled ? "01" : "00"}`;
}

export function parseTraceparent(value) {
  const match = traceparentPattern.exec(String(value ?? ""));
  if (!match || /^0+$/.test(match[1]) || /^0+$/.test(match[2])) return undefined;
  return { traceId: match[1], spanId: match[2], sampled: (Number.parseInt(match[3], 16) & 1) === 1 };
}

export function childSpanId(parentSpanId, name, ordinal = 0) {
  return digest(["child", parentSpanId, name, String(ordinal)]).slice(0, 16);
}

export function ciIdentity(env = process.env) {
  return {
    runId: env.GITHUB_RUN_ID ?? "local",
    runAttempt: env.GITHUB_RUN_ATTEMPT ?? "1",
    sha: env.GITHUB_SHA ?? "unknown",
    job: env.GITHUB_JOB ?? "local",
    shard: env.E2E_SHARD ?? "1/1",
  };
}
