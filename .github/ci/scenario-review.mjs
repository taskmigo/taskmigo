import { execFileSync } from "node:child_process";

import { checks } from "./impact.mjs";

// Expectations are independent of the planner's path matcher and selected outputs.
const ticket = "server/modules/ticket/src/test/java/io/taskmigo/ticket/type/application/OklchColorTest.java";
const language = "server/modules/internal/language/src/test/java/io/taskmigo/language/ContainsLanguageTest.java";
const benchmark =
  "server/benchmarks/authorization/src/jmh/java/io/taskmigo/benchmarks/authorization/EmbeddedLanguageCompilerBenchmark.java";
const client = "client/apps/web/src/__tests__/page.test.tsx";
const version = "scripts/versioning/version.test.mjs";
const backendChecks = ["kubernetes_integration", "qodana", "server"];
const clientChecks = ["client", "kubernetes_integration", "ui_visual"];

export const scenarios = {
  ticket: { paths: [ticket], selected: backendChecks },
  postgres: {
    paths: ["server/testing/postgres/src/test/java/io/taskmigo/testing/postgres/PostgresBackendDrainTest.java"],
    selected: backendChecks,
  },
  language: { paths: [language], selected: ["authorization_performance", ...backendChecks] },
  benchmark: { paths: [benchmark], selected: ["authorization_performance"] },
  client: { paths: [client], selected: clientChecks },
  version: { paths: [version], selected: [] },
  kubernetes: {
    paths: [".github/workflows/kubernetes-integration.yaml"],
    selected: ["aidlc", "kubernetes_integration"],
  },
  documentation: { paths: ["docs/audit-attribution.md"], selected: ["markdown"] },
  mixed: { paths: [ticket, client], selected: [...backendChecks, ...clientChecks] },
  unknown: { paths: [".ci-review-probe"], selected: checks, reason: "unclassified change" },
  "gate-failure": { paths: [version], selected: [], failure: "version" },
};

const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
const same = (left, right) => JSON.stringify([...left].sort()) === JSON.stringify([...right].sort());

export function reviewScenario({ scenario, paths, plan, needs, jobs }) {
  if (!Object.hasOwn(scenarios, scenario)) throw new Error("Unknown CI review scenario");
  const spec = scenarios[scenario];
  const fragment = `.changes/fragments/maintenance-ci-review-${scenario}.yaml`;
  const errors = [];
  if (!same(paths, [...spec.paths, fragment])) errors.push("Changed files differ from the scenario");
  const selected = new Set(["formatting", "version", "yaml", ...spec.selected]);
  if (!Array.isArray(plan?.selected) || !same(plan.selected, selected)) {
    errors.push("Planner selection differs from the independent expectation");
  }
  if (plan?.reason !== (spec.reason ?? "classified changes")) errors.push("Unexpected planner reason");

  const expected = Object.fromEntries(
    checks.map((check) => [check, selected.has(check) ? (spec.failure === check ? "failure" : "success") : "skipped"]),
  );
  expected.plan = "success";
  expected.gate = spec.failure ? "failure" : "success";
  if (!same(Object.keys(needs), Object.keys(expected))) errors.push("Incomplete workflow results");

  const rows = Object.entries(expected).map(([check, result]) => {
    const actual = needs[check]?.result ?? "missing";
    if (actual !== result) errors.push(`${check}: expected ${result}, got ${actual}`);
    return [check, result, actual, actual === result ? "PASS" : "FAIL"];
  });
  const gates = jobs.filter((job) => job.name === "CI gate");
  if (gates.length !== 1 || gates[0].status !== "completed" || gates[0].conclusion !== expected.gate) {
    errors.push("Actions API did not confirm the expected completed CI gate");
  }
  return { rows, errors };
}

export function scenarioPaths(base, head) {
  if (![base, head].every((value) => /^[a-f0-9]{40}$/.test(value))) {
    throw new Error("Invalid scenario revisions");
  }
  if (git("rev-parse", "HEAD").trim() !== head || git("rev-parse", "HEAD^").trim() !== base) {
    throw new Error("Scenario must be a direct child of its exact target revision");
  }
  return git("diff", "--name-only", "--no-renames", "-z", base, head, "--").split("\0").filter(Boolean);
}
