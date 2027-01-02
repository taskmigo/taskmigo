/**
 * Joins what the catalogue, native discovery, one run's executions and Quality Control each know about a Test Case.
 * Each keeps its own dimension; `state` only names the first thing that still stands between the case and proof.
 * Evidence of another revision, of an older version of the case or of a source that did not finish never counts.
 */
import { execFileSync } from "node:child_process";

import { testKey } from "../test-report/results.mjs";
import { findTests, sourcesOfLayer } from "./cases.mjs";

const failed = new Set(["failed", "broken"]);

/** Retries of one test share `run`. The last attempt decides, and an earlier failure makes a pass flaky. */
function finalAttempts(executions) {
  const runs = new Map();
  for (const execution of executions) {
    const key = JSON.stringify([execution.source, execution.run]);
    runs.set(key, [...(runs.get(key) ?? []), execution]);
  }
  return [...runs.values()].map((attempts) => {
    const ordered = attempts.toSorted((left, right) => (left.start ?? 0) - (right.start ?? 0));
    const last = ordered.at(-1);
    return { ...last, flaky: last.status === "passed" && ordered.some(({ status }) => failed.has(status)) };
  });
}

function execution(item, found, { results, head, dirty, unlisted }) {
  const outcome = (value, ...reasons) => ({ execution: value, ...(reasons.length ? { reasons } : {}) });
  if (!results) return outcome("not-supplied");
  if (results.sha !== head) {
    return outcome("insufficient-evidence", `The results are of ${results.sha}, and the checkout is ${head}.`);
  }
  if (dirty) return outcome("insufficient-evidence", "The checkout has changes that the results cannot cover.");
  const reference = `${item.id}:${item.fingerprint}`;
  const declared = (results.executions ?? []).filter((entry) => entry.reference.startsWith(`${item.id}:`));
  const attempts = finalAttempts(declared.filter((entry) => entry.reference === reference));
  if (attempts.some(({ status }) => failed.has(status))) return outcome("failed");
  // An implementation in a runner that was not listed could have failed or not run.
  if (unlisted.length) return outcome("insufficient-evidence", `Tests of ${unlisted.join(" and ")} were not listed.`);
  const sources = [...new Set(found.tests.map((test) => test.source))];
  const reasons = (results.gaps ?? [])
    .filter((gap) => sources.includes(gap.source))
    .map((gap) => `${gap.source} (${gap.variant}): ${gap.reason}`);
  if (declared.some((entry) => entry.reference !== reference)) reasons.push("Some results declare an older version.");
  // Each declaration is one implementation, and every test that it declares has to have run.
  // Results of Playwright name a test by its file and title only. Two declarations with one name cannot be told apart.
  const keys = found.tests.flatMap(({ source, names }) => [...new Set(names.map((name) => testKey(source, name)))]);
  if (new Set(keys).size < keys.length) reasons.push("Two implementations have one name in the results.");
  const matches = found.tests.map(({ source, names }) =>
    names.map((name) => attempts.filter((entry) => entry.source === source && entry.test === testKey(source, name))),
  );
  const unrun = found.tests.filter((test, index) => matches[index].some((matched) => !matched.length));
  if (!attempts.length && !reasons.length) return outcome("not-executed");
  if (unrun.length) {
    const files = [...new Set(unrun.map((test) => `${test.source} ${test.file}`))];
    reasons.push(`Not every implementation has a result: ${files.join(", ")}.`);
  }
  if (reasons.length) return outcome("insufficient-evidence", ...reasons);
  if (attempts.some(({ status }) => status !== "passed" && status !== "skipped")) {
    return outcome("insufficient-evidence", "A result has an unknown status.");
  }
  // A test that only skipped proves nothing, even when another implementation passed.
  if (matches.flat().some((matched) => matched.every(({ status }) => status === "skipped"))) return outcome("skipped");
  return { ...outcome("passed"), ...(attempts.some(({ flaky }) => flaky) ? { flaky: true } : {}) };
}

/** Only Quality Control writes this record. It holds for the reviewed revision and version of the case. */
function verification(item, { qc, head, parents = [], dirty, results }) {
  if (!qc?.verified?.includes(`${item.id}:${item.fingerprint}`)) return "not-recorded";
  // CI tests a pull request as a merge commit. Quality Control reviewed its head, which the results of that commit name
  // and which Git confirms to be a parent of it.
  const tested = results?.sha === head && parents.includes(results.headSha) ? results.headSha : undefined;
  // A change in the checkout was not reviewed.
  return !dirty && (qc.sha === head || (tested && qc.sha === tested)) ? "verified" : "outdated";
}

function state({ implementation, execution: ran, qc }) {
  if (implementation === "outdated") return "Outdated";
  if (implementation === "missing") return "Missing";
  if (implementation === "incomplete-discovery" || ran === "insufficient-evidence") return "Insufficient evidence";
  if (ran === "failed") return "Failed";
  if (ran === "skipped") return "Skipped";
  if (ran === "not-executed") return "Not executed";
  if (ran === "not-supplied") return "Implemented";
  return qc === "verified" ? "QC-verified" : "Passed";
}

export function revision(root) {
  const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
  const [head, ...parents] = git("rev-list", "--parents", "-1", "HEAD").split(" ");
  return { head, parents, dirty: git("status", "--porcelain") !== "" };
}

export async function caseEvidence(catalogue, root, ids, { requested, discover, results, qc, current } = {}) {
  const options = { requested, names: true, ...(discover ? { discover } : {}) };
  const found = await findTests(catalogue, root, ids, options);
  const at = current ?? revision(root);
  return found.map((entry) => {
    const item = catalogue.cases.find(({ id }) => id === entry.id);
    const unlisted = sourcesOfLayer(item.layer).filter(
      (source) =>
        (requested?.length && !requested.includes(source)) || entry.problems?.some((found) => found.source === source),
    );
    const { reasons = [], ...ran } = execution(item, entry, { results, unlisted, ...at });
    const dimensions = {
      implementation: entry.state,
      discovery: unlisted.length ? "incomplete" : "complete",
      ...ran,
      qc: verification(item, { qc, results, ...at }),
    };
    return {
      id: item.id,
      layer: item.layer,
      requirements: item.requirements,
      state: state(dimensions),
      specification: "active",
      ...dimensions,
      ...(reasons.length ? { reasons } : {}),
    };
  });
}

/** How far the cases of each requirement are proven. A requirement with no case is a catalogue gap, not listed here. */
export function requirementCoverage(entries, requirements) {
  return requirements.map((requirement) => {
    const states = {};
    for (const entry of entries.filter((item) => item.requirements.includes(requirement))) {
      states[entry.state] = (states[entry.state] ?? 0) + 1;
    }
    return { requirement, cases: Object.values(states).reduce((sum, count) => sum + count, 0), states };
  });
}
