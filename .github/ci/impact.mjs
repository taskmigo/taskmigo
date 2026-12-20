import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

export const checks = [
  "authorization_performance",
  "client",
  "dockerfiles",
  "formatting",
  "kubernetes_integration",
  "markdown",
  "mise",
  "policy",
  "qodana",
  "server",
  "shadcn_provenance",
  "version",
  "yaml",
  "ui_visual",
];

const always = ["formatting", "version"];
const conditional = checks.filter((check) => !always.includes(check));
const full = (reason) => ({ reason, selected: [...checks] });
const sha = (value) => typeof value === "string" && /^[a-f0-9]{40}$/.test(value) && !/^0+$/.test(value);
const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });

function digest(paths) {
  return createHash("sha256")
    .update(JSON.stringify([...paths].sort()))
    .digest("hex");
}

// Guard the action's input range and bounded JSON outputs; the action owns matching.
export function changeEvidence(eventName, event, runGit = git) {
  try {
    if (eventName !== "pull_request" && eventName !== "push") return { reason: "unsupported event" };
    const pr = event.pull_request;
    const head = eventName === "pull_request" ? pr.head.sha : event.after;
    const base = eventName === "pull_request" ? pr.base.sha : event.before;
    if (pr?.head.ref.startsWith("release/")) return { reason: "release pull request" };
    if (!sha(base) || !sha(head) || runGit("rev-parse", "HEAD").trim() !== head) {
      return { reason: "invalid or unavailable revision range" };
    }
    const mergeBase = runGit("merge-base", "--all", base, head).trim();
    if (!sha(mergeBase) || (eventName === "push" && mergeBase !== base)) {
      return { reason: "unverifiable revision range" };
    }
    const raw = runGit("diff", "--name-only", "--no-renames", "-z", mergeBase, head, "--");
    if (raw && !raw.endsWith("\0")) return { reason: "incomplete change evidence" };
    const paths = raw ? raw.slice(0, -1).split("\0") : [];
    if (
      paths.some((path) => !path || path.includes("\uFFFD")) ||
      Buffer.byteLength(JSON.stringify(paths)) > 32 * 1024
    ) {
      return { reason: "change evidence exceeds safe output bounds" };
    }
    return { base: mergeBase, head, digest: digest(paths) };
  } catch {
    return { reason: "unable to resolve exact Git changes" };
  }
}

export function evidenceFromEnvironment(env = process.env) {
  try {
    return changeEvidence(env.GITHUB_EVENT_NAME, JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, "utf8")));
  } catch {
    return { reason: "unable to read event" };
  }
}

export function planFromFilters(evidence, outcome, outputs) {
  if (!evidence?.base) return full(evidence?.reason ?? "unavailable Git evidence");
  if (outcome !== "success") return full("paths-filter did not succeed");
  try {
    const list = (key) => {
      const paths = JSON.parse(outputs[key]);
      if (
        !Array.isArray(paths) ||
        paths.some((path) => typeof path !== "string") ||
        new Set(paths).size !== paths.length
      ) {
        throw new Error("Invalid filter output");
      }
      return paths;
    };
    const all = list("all");
    if (digest(all) !== evidence.digest) return full("paths-filter did not cover the exact Git range");
    const universe = new Set(all);
    const covered = new Set();
    const selected = new Set(always);
    for (const name of ["shared", ...conditional]) {
      const paths = list(name);
      if (paths.some((path) => !universe.has(path))) return full("inconsistent filter output");
      if (name === "shared" && paths.length) return full("shared CI, tooling or version input");
      if (paths.length) selected.add(name);
      for (const path of paths) covered.add(path);
    }
    if (covered.size !== universe.size) return full("unclassified change");
    return { reason: "classified changes", selected: checks.filter((check) => selected.has(check)) };
  } catch {
    return full("invalid or incomplete filter output");
  }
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
