/** Turns the render records of the CI client build into spans of the current test execution, and reports them. */

import { randomBytes } from "node:crypto";

const prefix = "[render] {";
export const maxRenderRecords = 5_000;
// A safety bound only: the largest commit of the E2E suite had 119 distinct components.
const maxComponentsPerCommit = 500;
export const renderSpanName = "react.commit";

export function parseRenderRecord(text) {
  if (!text.startsWith(prefix)) return undefined;
  try {
    const record = JSON.parse(text.slice(prefix.length - 1));
    const validComponent = (component) =>
      Array.isArray(component) &&
      component.length === 6 &&
      typeof component[0] === "string" &&
      component.slice(1, 4).every(Number.isFinite) &&
      component[4] !== null &&
      typeof component[4] === "object" &&
      !Array.isArray(component[4]) &&
      Object.values(component[4]).every(Number.isFinite) &&
      typeof component[5] === "string";
    const valid =
      Number.isFinite(record.time) &&
      Number.isFinite(record.duration) &&
      Array.isArray(record.components) &&
      record.components.length <= 5000 &&
      record.components.every(validComponent);
    return valid ? record : undefined;
  } catch {
    return undefined;
  }
}

/** One span per commit. Components are `[name, renders, parentOnly, selfMs, reasons, parent]`, the slowest first. */
export function renderSpans(records, { traceId, spanId }) {
  return records.map((record) => {
    const components = [...record.components].sort((a, b) => b[3] - a[3] || b[2] - a[2]);
    return {
      traceId,
      spanId: randomBytes(8).toString("hex"),
      parentSpanId: spanId,
      name: renderSpanName,
      start: record.time,
      duration: record.duration,
      attributes: {
        "react.duration_ms": record.duration,
        "react.renders": components.reduce((sum, [, renders]) => sum + renders, 0),
        "react.parent_only": components.reduce((sum, [, , parentOnly]) => sum + parentOnly, 0),
        "react.components": JSON.stringify(components.slice(0, maxComponentsPerCommit)),
        "react.components_omitted": Math.max(0, components.length - maxComponentsPerCommit),
      },
    };
  });
}

function cell(value) {
  return String(value)
    .replace(/[\r\n]+/g, " ")
    .slice(0, 80)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("|", "&#124;")
    .replaceAll("@", "&#64;")
    .replaceAll("[", "&#91;");
}

function addCounts(target, counts = {}) {
  for (const [key, count] of Object.entries(counts)) target[key] = (target[key] ?? 0) + count;
}

const top = (counts, limit = 3) =>
  Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([key, count]) => `${key} ×${count}`)
    .join(", ");

export function summarizeRenders(spans) {
  const components = new Map();
  const tests = new Map();
  for (const span of spans) {
    if (span.name !== renderSpanName) continue;
    const test = tests.get(span.traceId) ?? { traceId: span.traceId, commits: 0, renderMs: 0, parentOnly: 0 };
    test.commits += 1;
    test.renderMs += span.attributes["react.duration_ms"] ?? 0;
    test.parentOnly += span.attributes["react.parent_only"] ?? 0;
    tests.set(span.traceId, test);
    const entries = JSON.parse(span.attributes["react.components"] ?? "[]");
    for (const [name, renders, parentOnly, selfMs, reasons, parent] of entries) {
      const total = components.get(name) ?? { name, renders: 0, parentOnly: 0, selfMs: 0, reasons: {}, parents: {} };
      total.renders += renders;
      total.parentOnly += parentOnly;
      total.selfMs += selfMs;
      addCounts(total.reasons, reasons);
      if (parent) addCounts(total.parents, { [parent]: renders });
      components.set(name, total);
    }
  }
  return {
    components: [...components.values()].sort((a, b) => b.parentOnly - a.parentOnly || b.selfMs - a.selfMs),
    tests: [...tests.values()].sort((a, b) => b.renderMs - a.renderMs),
  };
}

/** Everything known about one component, with the executions that rendered it, for fixing and re-measuring it. */
export function componentEvidence(spans, name, names = new Map()) {
  const matching = spans.filter(
    (span) =>
      span.name === renderSpanName &&
      JSON.parse(span.attributes["react.components"] ?? "[]").some(([component]) => component === name),
  );
  const component = summarizeRenders(matching).components.find((item) => item.name === name);
  if (!component) return { component: name, found: false };
  const executions = [...new Set(matching.map((span) => span.traceId))];
  return { ...component, found: true, executions: executions.map((traceId) => names.get(traceId) ?? traceId) };
}

export function renderReport(spans, names = new Map()) {
  const { components, tests } = summarizeRenders(spans);
  if (tests.length === 0) {
    return "## React render performance\n\nNo render evidence was captured, so there is no conclusion.\n";
  }
  return [
    "## React render performance",
    "",
    `${tests.length} E2E executions, profiling build of the integration image. Numbers are not release timings.`,
    "",
    "| Component | Rendered by | Renders only because the parent did | All renders | Self ms | Top reasons |",
    "|---|---|---:|---:|---:|---|",
    ...components
      .slice(0, 10)
      .map(
        (item) =>
          `| ${cell(item.name)} | ${cell(top(item.parents, 2))} | ${item.parentOnly} | ${item.renders} | ${item.selfMs.toFixed(1)} | ${cell(top(item.reasons))} |`,
      ),
    "",
    "Renders with unchanged props, state and context are candidates to investigate, not proof of waste.",
    "For one component run `diag renders --component <name>`; for one test run `diag renders --test <title>`.",
    "",
    "<details><summary>Slowest tests by React render time</summary>",
    "",
    "| Test | Commits | Render ms | Parent-only renders |",
    "|---|---:|---:|---:|",
    ...tests
      .slice(0, 15)
      .map(
        (test) =>
          `| ${cell(names.get(test.traceId) ?? test.traceId)} | ${test.commits} | ${test.renderMs.toFixed(0)} | ${test.parentOnly} |`,
      ),
    "",
    "</details>",
    "",
  ].join("\n");
}
