import { spawnSync } from "node:child_process";

const markdownlint = "markdownlint-cli2@0.24.2"; // the version inside the action of .github/workflows/markdown.yaml
const yamllint = "yamllint==1.38.0"; // the version that .github/workflows/yaml.yaml installs

/** Runs a command and returns its combined output, or undefined when the command does not exist. */
function execute(root, command, args, env = {}) {
  const result = spawnSync(command, args, {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, ...env },
    maxBuffer: 64 * 1024 * 1024,
  });
  if (result.error?.code === "ENOENT") return undefined;
  return { ok: result.status === 0, output: ((result.stdout ?? "") + (result.stderr ?? "")).trim() };
}

function git(root, ...args) {
  const result = execute(root, "git", args);
  if (!result?.ok) throw new Error("git " + args[0] + " failed: " + (result?.output ?? "Git is missing"));
  return result.output;
}

/** Resolves the current target branch, so that a branch behind it is found here and not by the Version gate. */
export function resolveBase(root, baseRef) {
  git(root, "fetch", "--quiet", "--no-tags", "origin", "refs/heads/" + baseRef);
  return git(root, "rev-parse", "FETCH_HEAD");
}

/**
 * The checks that a runner finishes in seconds. Markdown and YAML may download their linter on the first run. Each one repeats a CI job,
 * so a failure here is a failure there. A check returns a problem, or the reason why it could not run.
 */
export function preflightChecks(root, { base, baseRef }, versionPolicy, run = execute) {
  const files = (...patterns) =>
    git(root, "ls-files", "--", ...patterns)
      .split("\n")
      .filter(Boolean);
  const node = (...args) => run(root, process.execPath, args);
  const failure = (result) => (result.ok ? undefined : { problem: result.output });

  return [
    {
      // The other checks read the working tree, so an uncommitted repair would pass here and fail in CI.
      name: "Changes are committed",
      check: () => {
        const { output } = run(root, "git", ["status", "--short"]);
        return output ? { problem: "Commit or stash these files:\n" + output } : undefined;
      },
    },
    {
      name: "Branch is up to date",
      check: () =>
        run(root, "git", ["merge-base", "--is-ancestor", base, "HEAD"]).ok
          ? undefined
          : { problem: "Rebase onto the current origin/" + baseRef + " (" + base + ")." },
    },
    {
      name: "Version, commit messages and changelog",
      check: () => versionPolicy(base, git(root, "rev-parse", "HEAD")),
    },
    {
      name: "Formatting (fix: pnpm run format:fix)",
      check: () => failure(run(root, "pnpm", ["run", "format:check"])),
    },
    {
      name: "Markdown",
      check: () => failure(run(root, "pnpm", ["--silent", "dlx", markdownlint, ...files("*.md")])),
    },
    {
      name: "YAML",
      check: () => {
        const targets = files("*.yaml", "*.yml", ".yamllint");
        const result =
          run(root, "yamllint", targets) ?? run(root, "uvx", ["--quiet", "--from", yamllint, "yamllint", ...targets]);
        return result ? failure(result) : { skipped: "install yamllint or uv to check YAML before CI does" };
      },
    },
    {
      name: "Policy",
      check: () =>
        failure(node("--test", ".github/policy/*.test.mjs")) ??
        failure(run(root, process.execPath, [".github/policy/test-cases.mjs"], { TEST_CASE_BASE: base })) ??
        failure(node(".github/policy/check-requirement-identity.mjs", base)),
    },
    {
      name: "CI contracts",
      check: () => failure(node("--test", ".github/ci/*.test.mjs", ".github/ci/integration/*.test.mjs")),
    },
  ];
}

/** Runs every check, so that one push repairs all the problems, and returns whether none failed. */
export async function preflight(checks, log = console.log) {
  let passed = true;
  for (const { name, check } of checks) {
    let result;
    try {
      result = await check();
    } catch (error) {
      result = { problem: error.message };
    }
    if (result?.problem !== undefined) {
      passed = false;
      log("✗ " + name + "\n" + result.problem.replace(/^/gm, "  "));
    } else {
      log(result?.skipped ? "- " + name + ": skipped, " + result.skipped : "✓ " + name);
    }
  }
  return passed;
}
