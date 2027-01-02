import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { inputs } from "./inputs.mjs";

export const checks = [
  "client",
  "design",
  "dockerfiles",
  "formatting",
  "kubernetes_integration",
  "kubernetes_sandbox",
  "markdown",
  "mise",
  "policy",
  "qodana",
  "react_doctor",
  "server",
  "shadcn_provenance",
  "traceability",
  "version",
  "yaml",
  "ui_visual",
];

// These read every file or the commits, so their inputs always change.
const always = ["formatting", "version"];
// Production deploys more pods than Sandbox for the same scenarios, so it verifies only what is on `next`.
const nextOnly = ["kubernetes_integration"];
// Worth reusing. The result of these depends on their inputs alone, in the merge commit and in the target branch.
// Qodana is not one of them, because it scans the head commit.
const reusable = ["client", "kubernetes_sandbox", "react_doctor", "server", "traceability", "ui_visual"];

const git = (root, args, env = {}) =>
  execFileSync("git", ["-C", root, ...args], {
    encoding: "utf8",
    env: { ...process.env, ...env },
    maxBuffer: 64 * 1024 * 1024,
  });

const pathspec = (pattern) =>
  pattern.startsWith("!") ? ":(top,exclude,glob)" + pattern.slice(1) : ":(top,glob)" + pattern;

/** Lists the files that each check depends on in one commit, each with its mode and content hash. */
export function inputFiles(commit, root = ".") {
  const directory = mkdtempSync(join(tmpdir(), "inputs-"));
  try {
    const env = { GIT_INDEX_FILE: join(directory, "index") };
    git(root, ["read-tree", commit], env);
    const list = (patterns = []) =>
      git(root, ["ls-files", "--stage", "-z", "--", ...patterns.map(pathspec)], env)
        .split("\0")
        .filter(Boolean);
    const files = Object.fromEntries(Object.entries(inputs).map(([name, patterns]) => [name, list(patterns)]));
    const named = new Set(Object.values(files).flat());
    // A file that no list names could matter to every check.
    const common = [...files.shared, ...list().filter((file) => !named.has(file))];
    return Object.fromEntries(
      checks
        .filter((check) => !always.includes(check))
        .map((check) => [check, [...new Set([...common, ...files[check]])].sort()]),
    );
  } finally {
    rmSync(directory, { recursive: true });
  }
}

/** Identifies the content of every input of every check in one commit. */
export function inputIdentities(commit, root) {
  return Object.fromEntries(
    Object.entries(inputFiles(commit, root)).map(([check, files]) => [
      check,
      createHash("sha256")
        .update([check, ...files].join("\0"))
        .digest("hex"),
    ]),
  );
}

/**
 * Selects the checks of a run: every check whose inputs differ from the base.
 *
 * A pull request leaves out a check that already passed in it with the same inputs, compared with the same ones in the
 * target branch: React Doctor judges only what a pull request adds. It runs the scenarios in Sandbox alone, and `next`
 * runs them in both environments, because a release needs both.
 */
export function planVerification({ pullRequest, base, head, verified = [] }) {
  const identities =
    pullRequest && base && head ? Object.fromEntries(reusable.map((name) => [name, base[name] + head[name]])) : {};
  const possible = checks.filter((check) => !pullRequest || !nextOnly.includes(check));
  const plan = (reason, selected, reused = []) => ({
    reason,
    selected: possible.filter((check) => always.includes(check) || selected.has(check)),
    reused,
    verified: pullRequest ? verified : [],
    identities,
  });
  if (!base || !head) return plan("Unknown inputs", new Set(checks));

  const changed = new Set(checks.filter((check) => head[check] !== base[check]));
  if (!pullRequest) return plan("Changed inputs", changed);
  const passed = new Set(verified);
  const reused = [...changed].filter((check) => identities[check] && passed.has(identities[check]));
  for (const check of reused) changed.delete(check);
  return plan("Changed inputs", changed, reused);
}

/** The inputs that passed in this pull request, including the ones of this run, even if it was cancelled. */
export function verifiedInputs(plan, needs) {
  // A cancellation between the capture and the comparison leaves UI Visual with a skipped job, which is no failure.
  const passes = (check) =>
    needs[check]?.result === "success" && (check !== "ui_visual" || needs[check].outputs?.comparison === "success");
  const selected = new Set(plan.selected);
  const passed = Object.entries(plan.identities)
    .filter(([check]) => selected.has(check) && passes(check))
    .map(([, identity]) => identity);
  return [...new Set([...plan.verified, ...passed])].slice(-100);
}

/** Plans the current run. Whatever cannot be read leads to more checks, never to fewer. */
export function planRun({ context, core }, root = ".") {
  const { eventName, payload, sha } = context;
  const input = { pullRequest: eventName === "pull_request" };
  try {
    // A pull request verifies its merge commit, whose first parent is the target branch.
    const base = input.pullRequest ? git(root, ["rev-parse", sha + "^1"]).trim() : payload.before;
    if (payload.changes?.base && base !== payload.pull_request.base.sha) {
      throw new Error("the merge commit does not have the new target branch yet");
    }
    input.head = inputIdentities(sha, root);
    input.base = inputIdentities(base, root);
  } catch (error) {
    core.warning("Cannot compare the inputs of the checks: " + error.message);
  }
  try {
    input.verified = JSON.parse(readFileSync(join(root, "verified-inputs.json"), "utf8"));
  } catch {
    core.info("Nothing is verified yet in this pull request.");
  }
  const plan = planVerification(input);
  core.info(plan.reason + ". Selected: " + plan.selected.join(", "));
  if (plan.reused.length) core.info("Passed before with the same inputs: " + plan.reused.join(", "));
  return plan;
}

// Enforce the exact selection contract and the completeness of needs.
export function allowedSkips(plan, needs) {
  if (!Array.isArray(plan?.selected)) throw new Error("Invalid change impact plan");
  const selected = new Set(plan.selected);
  if (
    selected.size !== plan.selected.length ||
    [...selected].some((check) => !checks.includes(check)) ||
    always.some((check) => !selected.has(check))
  ) {
    throw new Error("Invalid change impact plan");
  }
  const expected = ["plan", ...checks];
  if (Object.keys(needs).length !== expected.length || expected.some((check) => !needs[check]?.result)) {
    throw new Error("Incomplete verification results");
  }
  const skips = checks.filter((check) => !selected.has(check));
  if (skips.some((check) => needs[check].result !== "skipped")) {
    throw new Error("Unselected verification did not skip");
  }
  return skips;
}

export function requireSuccessfulVerification(plan, needs) {
  allowedSkips(plan, needs);
  const failed = ["plan", ...plan.selected].filter((name) => needs[name].result !== "success");
  if (failed.length) {
    throw new Error(
      "Verification did not succeed: " + failed.map((name) => name + "=" + needs[name].result).join(", "),
    );
  }
}
