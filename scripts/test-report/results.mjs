/**
 * Turns the raw Allure results of one job into the results that may be uploaded, and joins the results of every job for
 * Allure Report 3. Raw results hold assertion values, steps and attachments, which can carry credentials and personal
 * data, so only the fields named here leave the job. Traces, screenshots and videos stay in the native artifacts.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { redactTelemetryText, redactText } from "../../client/packages/foundation/src/node/redaction.ts";

export const sources = ["junit", "vitest", "playwright-e2e", "playwright-visual"];

/**
 * What each selected check of CI has to upload, so that a missing job or matrix part shows even when another one of the
 * same source reported. The names are the ones that the workflows pass to `collect-test-results`.
 */
export const checkResults = {
  server: { source: "junit", variants: ["build", "web-tests"] },
  client: {
    source: "vitest",
    variants: [
      "node",
      "modern-chromium",
      "modern-firefox",
      "modern-webkit",
      "chromium-125",
      "firefox-137",
      "webkit-17.4",
    ],
  },
  kubernetes_integration: { source: "playwright-e2e", variants: ["production"] },
  kubernetes_sandbox: { source: "playwright-e2e", variants: ["sandbox"] },
  ui_visual: { source: "playwright-visual", variants: ["capture", "compare"] },
};

/** @param pullRequest a pull request runs the component tests of the oldest supported browsers only */
export function expectedResults(selected, { pullRequest = false } = {}) {
  return selected.flatMap((check) => {
    const { source, variants = [] } = checkResults[check] ?? {};
    return variants
      .filter((variant) => !pullRequest || !variant.startsWith("modern-"))
      .map((variant) => ({ source, variant }));
  });
}
const statuses = new Set(["passed", "failed", "broken", "skipped", "unknown"]);
const messageLimit = 500;
/** Labels that the adapters set and that say nothing about the data of a test. */
const keptLabels = new Set([
  "framework",
  "language",
  "package",
  "parentSuite",
  "suite",
  "subSuite",
  "testClass",
  "testMethod",
  "feature",
  "testcase",
  "requirement",
  "layer",
  "bug",
  "tag",
]);

const hash = (value) => createHash("md5").update(value).digest("hex");
const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));
const writeJson = (file, value) => writeFileSync(file, JSON.stringify(value));

const layerByFile = [
  [/\.e2e\.spec\.ts/, "e2e"],
  [/\.visual\.spec\.ts/, "visual"],
  [/\.unit\.test\.tsx?/, "unit"],
  [/\.integration\.test\.ts/, "integration"],
  [/\.browser\.test\.tsx/, "browser"],
  [/IntegrationTest\b/, "integration"],
  [/UnitTest\b/, "unit"],
];

function layerOfResult(result, source) {
  if (source === "playwright-visual") return "visual";
  if (source === "playwright-e2e") return "e2e";
  return layerByFile.find(([pattern]) => pattern.test(result.fullName ?? ""))?.[1];
}

/**
 * The declared metadata of a test: JUnit tags arrive as `tag` labels, Playwright annotations as steps and Vitest meta as
 * labels of `test/allure-setup.ts`.
 */
function declaredLabels(result) {
  const found = [];
  for (const { name, value } of result.labels ?? []) {
    if (name === "tag") {
      const declared = /^(testcase|requirement|feature)[:/](.+)$/.exec(value);
      if (declared) found.push([declared[1], declared[2]]);
      else if (value.startsWith("@feature/")) found.push(["feature", value.slice("@feature/".length)]);
    }
  }
  for (const step of result.steps ?? []) {
    const annotation = /^(testcase|requirement): (.+)$/.exec(step.name ?? "");
    if (annotation) found.push([annotation[1], annotation[2]]);
  }
  for (const [, bug] of (result.fullName + " " + result.name).matchAll(/\[#(\d+)\]/g)) found.push(["bug", bug]);
  return found;
}

/**
 * Only the first line, because the compared values usually follow it. It can still hold one, and masking finds known
 * shapes only.
 */
/** Allure reads its history by line, and Node also ends a line at these separators, which JSON leaves as they are. */
const clean = (text) => redactText(String(text)).replace(/[\u2028\u2029]/g, " ");

const shorten = (text) => {
  if (text === undefined) return undefined;
  const [first] = String(text)
    .replace(/\u001b\[[0-9;]*m/g, "")
    .trim()
    .split("\n");
  return redactTelemetryText(clean(first)).slice(0, messageLimit);
};

/**
 * Allure tells tests apart by `testCaseId` and parameters, and `testCaseId` of a JUnit parameterized test leaves the
 * invocation out. This keeps it as a hash, which the retries of one invocation share.
 */
const invocationOf = (result) =>
  hash(
    (result.parameters ?? []).find(({ name }) => name === "UniqueId")?.value ??
      result.historyId ??
      result.fullName ??
      result.name,
  );

export function sanitizeResult(result, { source, variant, occurrence = 0 }) {
  const project = (result.parameters ?? []).find(({ name }) => /^project$/i.test(name))?.value;
  const labels = (result.labels ?? [])
    .filter(({ name }) => keptLabels.has(name))
    .concat(declaredLabels(result).map(([name, value]) => ({ name, value })))
    .map(({ name, value }) => ({ name, value: clean(value) }));
  const layer = layerOfResult(result, source);
  if (layer) labels.push({ name: "layer", value: layer });
  labels.push({ name: "runner", value: source }, { name: "variant", value: variant });
  const unique = [...new Map(labels.map((label) => [label.name + "\0" + label.value, label])).values()];
  const invocation = occurrence ? `${invocationOf(result)}-${occurrence}` : invocationOf(result);
  const parameters = [
    ...(project ? [{ name: "project", value: project }] : []),
    { name: "variant", value: variant },
    { name: "invocation", value: invocation, mode: "hidden" },
  ];
  // Retries of one test in one run share this identity. Another browser, job or runner must not merge with them.
  const identity = hash(
    [source, variant, project ?? "", result.historyId ?? result.fullName ?? result.name, invocation].join("\0"),
  );
  const message = shorten(result.statusDetails?.message);
  return {
    uuid: result.uuid,
    name: clean(result.name),
    fullName: result.fullName === undefined ? undefined : clean(result.fullName),
    historyId: identity,
    testCaseId: result.testCaseId,
    status: statuses.has(result.status) ? result.status : "unknown",
    statusDetails: message === undefined ? {} : { message },
    stage: "finished",
    labels: unique,
    parameters,
    steps: [],
    attachments: [],
    links: [],
    start: result.start,
    stop: result.stop,
  };
}

/**
 * @param jobStatus the status of the job that ran the tests. A job that was cancelled, or that left no result, does not
 * give complete evidence.
 */
export function collect(options) {
  const { input, output, source, variant, jobStatus, sha, runId, runAttempt, pullRequest, statusOnly } = options;
  if (!sources.includes(source)) throw new Error("Unknown source: " + source);
  rmSync(output, { recursive: true, force: true });
  mkdirSync(output, { recursive: true });
  const files = existsSync(input) ? readdirSync(input).filter((name) => name.endsWith("-result.json")) : [];
  const counts = {};
  // Only Playwright retries. Elsewhere, results with one identity are tests with one title, and each has to show.
  const seen = new Map();
  const raws = files
    .map((name) => [name, readJson(join(input, name))])
    .toSorted(([, left], [, right]) => (left.start ?? 0) - (right.start ?? 0));
  for (const [name, raw] of raws) {
    const key = JSON.stringify([invocationOf(raw), raw.parameters?.find((p) => /^project$/i.test(p.name))?.value]);
    const occurrence = source.startsWith("playwright") ? 0 : (seen.get(key) ?? 0);
    seen.set(key, occurrence + 1);
    const result = sanitizeResult(raw, { source, variant, occurrence });
    counts[result.status] = (counts[result.status] ?? 0) + 1;
    writeJson(join(output, name), result);
  }
  const manifest = {
    schema: 1,
    source,
    variant,
    sha,
    runId,
    runAttempt,
    pullRequest: pullRequest || null,
    jobStatus,
    results: files.length,
    counts,
    // A job that failed may have stopped before every test ran, such as at a step before the last test step.
    // A job that only reports its status ran tests without the reporter.
    ...(statusOnly ? { statusOnly: true } : {}),
    complete: (statusOnly || files.length > 0) && jobStatus === "success",
  };
  writeJson(join(output, "manifest.json"), manifest);
  return manifest;
}

/** A visible result for evidence that is missing, so that a report never shows its absence as success. */
function missingResult({ source, variant, reason }) {
  const name = `Incomplete execution evidence: ${source} (${variant})`;
  const uuid = hash(name);
  return {
    uuid,
    name,
    fullName: name,
    historyId: uuid,
    status: "broken",
    statusDetails: { message: reason },
    stage: "finished",
    labels: [
      { name: "runner", value: source },
      { name: "suite", value: "Incomplete evidence" },
    ],
    parameters: [],
    steps: [],
    attachments: [],
    links: [],
    start: 0,
    stop: 0,
  };
}

/**
 * Joins the uploaded results of one run. `input` holds one directory for each artifact, or the files of the only
 * artifact, because `actions/download-artifact` does not nest a single one. `expected` names the `{ source, variant }`
 * results that the run selected; without `variant`, any one of the source answers.
 */
export function merge({ input, output, sha, runId, expected = [] }) {
  rmSync(output, { recursive: true, force: true });
  mkdirSync(output, { recursive: true });
  let directories = existsSync(input)
    ? readdirSync(input, { withFileTypes: true }).filter((entry) => entry.isDirectory())
    : [];
  if (existsSync(join(input, "manifest.json"))) directories = [{ name: "." }];
  const manifests = [];
  const rejected = [];
  const gaps = [];
  const results = [];
  for (const { name } of directories) {
    const directory = join(input, name);
    const file = join(directory, "manifest.json");
    if (!existsSync(file)) {
      rejected.push({ artifact: name, reason: "no manifest" });
      continue;
    }
    const manifest = readJson(file);
    // Evidence of another revision or run would answer for code that was not tested.
    if (manifest.sha !== sha || String(manifest.runId) !== String(runId)) {
      rejected.push({ artifact: name, reason: `revision ${manifest.sha} of run ${manifest.runId}` });
      continue;
    }
    manifests.push(manifest);
    if (!manifest.complete) {
      gaps.push({ ...manifest, reason: `Job ${manifest.jobStatus} with ${manifest.results} results` });
    }
    for (const result of readdirSync(directory).filter((entry) => entry.endsWith("-result.json"))) {
      const value = readJson(join(directory, result));
      results.push(value);
      writeJson(join(output, result), value);
    }
  }
  for (const { source, variant } of expected) {
    const answers = (manifest) => manifest.source === source && (!variant || manifest.variant === variant);
    if (!manifests.some(answers)) {
      gaps.push({ source, variant: variant ?? "all", reason: "Selected, but no job uploaded results" });
    }
  }
  for (const gap of gaps) {
    const result = missingResult(gap);
    writeJson(join(output, result.uuid + "-result.json"), result);
  }
  return { sha, runId, manifests, rejected, gaps, results };
}

/**
 * One key for a test, from the name in its result or from the name that native discovery lists, so that each
 * declaration can be found among the results. A name that does not match reads as not run, never as run.
 */
export function testKey(source, name) {
  // Allure collapses the spaces of a title, and native discovery keeps them.
  const named = redactText(String(name)).replace(/\s+/g, " ").trim();
  if (source === "junit") return hash(named.replace(/[#$]/g, "."));
  if (source === "vitest") {
    const path = named.includes(" › ") ? named.replace(/^client\//, "") : named.slice(named.indexOf(":") + 1);
    return hash(path.replace(" › ", "#").replaceAll(" > ", " "));
  }
  // Playwright's `--list` omits the describe titles of some entries, so only the file and the title identify a test.
  const parts = named.split(" › ");
  return hash(`${parts[0].split("/").at(-1)} › ${parts.at(-1)}`);
}

/**
 * What joins an execution to the Test Cases that its test declares, and nothing else: Allure holds the rest. `test`
 * tells implementations apart without repeating their names.
 */
export function executions(results) {
  return results.flatMap((result) =>
    result.labels
      .filter(({ name }) => name === "testcase")
      .map(({ value }) => {
        const source = result.labels.find(({ name }) => name === "runner")?.value;
        const test = testKey(source, result.fullName ?? result.name);
        return { reference: value, source, test, run: result.historyId, status: result.status, start: result.start };
      }),
  );
}

/** A result that failed and then passed in the same run is flaky, not passed. */
export function totals(results) {
  const tests = new Map();
  for (const result of results) {
    const known = tests.get(result.historyId) ?? [];
    known.push(result);
    tests.set(result.historyId, known);
  }
  const total = { tests: tests.size, passed: 0, failed: 0, skipped: 0, flaky: 0, unknown: 0 };
  for (const attempts of tests.values()) {
    const ordered = attempts.toSorted((left, right) => (left.start ?? 0) - (right.start ?? 0));
    const last = ordered.at(-1).status;
    const failedBefore = ordered.some(({ status }) => status === "failed" || status === "broken");
    if (last === "passed" && failedBefore) total.flaky += 1;
    else if (last === "broken") total.failed += 1;
    else total[last] += 1;
  }
  return total;
}

const countRow = (name, results) => {
  const total = totals(results);
  return `| ${name} | ${total.tests} | ${total.passed} | ${total.failed} | ${total.flaky} | ${total.skipped} |`;
};

const countHeader = (first) => [
  `| ${first} | Tests | Passed | Failed | Flaky | Skipped |`,
  "| --- | ---: | ---: | ---: | ---: | ---: |",
];

/** A test can declare several features and counts in each. The names reach a comment, so only feature keys do. */
function featureRows(results) {
  const features = new Map();
  for (const result of results) {
    const declared = result.labels
      .filter(({ name, value }) => name === "feature" && /^[a-z][a-z0-9-]*$/.test(value))
      .map(({ value }) => value);
    for (const feature of new Set(declared.length ? declared : ["(no feature)"])) {
      if (!features.has(feature)) features.set(feature, []);
      features.get(feature).push(result);
    }
  }
  return [...features]
    .sort(([a], [b]) => Number(a.startsWith("(")) - Number(b.startsWith("(")) || a.localeCompare(b))
    .map(([feature, tests]) => countRow(feature, tests));
}

export function summarize({ sha, manifests, rejected, gaps, results, reused = [] }) {
  const rows = [...new Set(manifests.map(({ source }) => source))].sort().map((source) =>
    countRow(
      source,
      results.filter((result) => result.labels.some((l) => l.name === "runner" && l.value === source)),
    ),
  );
  const features = featureRows(results);
  const lines = [
    "## Test execution report",
    "",
    `Revision \`${sha}\`. This reports what ran; it is not a quality gate, a traceability result or a Quality Control verdict.`,
    "The component tests on the oldest supported browsers report only their job status, not their tests.",
    ...(reused.length ? [`Reused from an earlier run, so not in this report: ${reused.join(", ")}.`] : []),
    "",
    ...countHeader("Runner"),
    ...rows,
    ...(features.length
      ? [
          "",
          "A test with several features counts in each, so these rows add up to more than the total.",
          "",
          ...countHeader("Feature"),
          ...features,
        ]
      : []),
  ];
  if (gaps.length) {
    lines.push("", "**Incomplete evidence**, which is not a pass:", "");
    lines.push(...gaps.map((gap) => `- ${gap.source} (${gap.variant}): ${gap.reason}`));
  }
  if (rejected.length) {
    lines.push("", "Rejected artifacts:", "", ...rejected.map((item) => `- ${item.artifact}: ${item.reason}`));
  }
  return lines.join("\n") + "\n";
}
