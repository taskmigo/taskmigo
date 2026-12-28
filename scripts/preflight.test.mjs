import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { preflight, preflightChecks } from "./preflight.mjs";

const repositoryRoot = fileURLToPath(new URL("../", import.meta.url));
const base = "b".repeat(40);
const passed = { ok: true, output: "" };
const missing = Symbol("missing");

/** Records every command, which passes unless `respond` names another result. `missing` is a command that is absent. */
function runner(respond = () => undefined) {
  const commands = [];
  const run = (_root, command, args) => {
    const line = [command === process.execPath ? "node" : command, ...args].join(" ");
    commands.push(line);
    const response = respond(line) ?? passed;
    return response === missing ? undefined : response;
  };
  return { commands, run };
}

const checks = (run, policy = () => undefined) =>
  preflightChecks(repositoryRoot, { base, baseRef: "next" }, policy, run);

test("preflight reports every problem at once and fails on any", async () => {
  const { run } = runner((line) =>
    line.startsWith("pnpm run format:check") || line.startsWith("git merge-base")
      ? { ok: false, output: "first line\nsecond line" }
      : undefined,
  );
  const log = [];
  const policy = () => {
    throw new Error("Ordinary PR must add exactly one changelog fragment; found 0");
  };
  assert.equal(await preflight(checks(run, policy), (line) => log.push(line)), false);
  const report = log.join("\n");
  assert.match(report, /✗ Branch is up to date\n  Rebase onto the current origin\/next/);
  assert.match(report, /✗ Version, commit messages and changelog\n  Ordinary PR must add exactly one/);
  assert.match(report, /✗ Formatting.*\n  first line\n  second line/);
  assert.match(report, /✓ Markdown/);
  assert.equal(await preflight(checks(runner().run), () => undefined), true);
});

test("a missing YAML linter is reported and never counts as a pass or a failure", async () => {
  const { commands, run } = runner((line) => (/^(yamllint|uvx) /.test(line) ? missing : undefined));
  const log = [];
  assert.equal(await preflight(checks(run), (line) => log.push(line)), true);
  assert.ok(log.some((line) => line.startsWith("- YAML: skipped, ")));
  assert.ok(commands.some((line) => line.startsWith("uvx ")));
});

test("preflight runs the versions and commands of the CI jobs that it stands for", () => {
  const { commands, run } = runner((line) => (line.startsWith("yamllint ") ? missing : undefined));
  for (const { check } of checks(run)) check();
  const workflow = (name) => readFileSync(join(repositoryRoot, ".github/workflows", name + ".yaml"), "utf8");
  // An update of the action can bring another linter version, which the preflight then has to follow.
  assert.ok(workflow("markdown").includes("markdownlint-cli2-action@v25.1.0"));
  assert.ok(commands.some((line) => line.startsWith("pnpm --silent dlx markdownlint-cli2@0.24.2 ")));
  const version = /yamllint==[\d.]+/.exec(workflow("yaml"))?.[0];
  assert.ok(commands.some((line) => line.startsWith("uvx --quiet --from " + version + " yamllint ")));
  assert.ok(workflow("policy").includes("node --test .github/policy/*.test.mjs"));
  assert.ok(commands.includes("node --test .github/policy/*.test.mjs"));
  assert.ok(commands.includes("node .github/policy/check-requirement-identity.mjs " + base));
  assert.ok(
    workflow("ci-verification").includes("node --test .github/ci/*.test.mjs .github/ci/integration/*.test.mjs"),
  );
  assert.ok(commands.includes("node --test .github/ci/*.test.mjs .github/ci/integration/*.test.mjs"));
});

test("an uncommitted repair does not pass for the commit", async () => {
  const { run } = runner((line) =>
    line === "git status --short" ? { ok: true, output: "?? docs/index.md" } : undefined,
  );
  const log = [];
  assert.equal(await preflight(checks(run), (line) => log.push(line)), false);
  assert.match(log.join("\n"), /✗ Changes are committed\n  Commit or stash these files:\n  \?\? docs\/index\.md/);
});

function repository(t) {
  const root = mkdtempSync(join(tmpdir(), "taskmigo-push-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const env = {
    PATH: [dirname(process.execPath), "/usr/bin", "/bin"].join(delimiter),
    HOME: root,
    GIT_CONFIG_NOSYSTEM: "1",
  };
  const work = join(root, "work");
  const git = (...args) => execFileSync("git", args, { cwd: work, env, encoding: "utf8", stdio: "pipe" });
  mkdirSync(join(work, "scripts"), { recursive: true });
  mkdirSync(join(work, ".githooks"));
  mkdirSync(join(work, "node_modules"));
  copyFileSync(join(repositoryRoot, ".githooks/pre-push"), join(work, ".githooks/pre-push"));
  chmodSync(join(work, ".githooks/pre-push"), 0o755);
  // Stands for the preflight: it records that it ran, and fails when the tree says so.
  writeFileSync(
    join(work, "scripts/cli.mjs"),
    `import { existsSync, writeFileSync } from "node:fs";
writeFileSync("../ran-" + Date.now() + "-" + process.argv[2] + (process.env.GIT_DIR ? "-git-dir" : ""), "");
process.exitCode = existsSync("broken") ? 1 : 0;
`,
  );
  execFileSync("git", ["init", "--quiet", "--bare", join(root, "remote.git")], { env });
  git("init", "--quiet", "--initial-branch=feature");
  git("config", "user.name", "Hook Test");
  git("config", "user.email", "hook@example.invalid");
  git("config", "core.hooksPath", ".githooks");
  git("remote", "add", "origin", join(root, "remote.git"));
  const commit = (message) => {
    git("add", ".");
    git("commit", "--quiet", "--allow-empty", "-m", message);
  };
  commit("feat: base");
  const push = (args, extra = {}) =>
    spawnSync("git", ["push", "--quiet", "origin", ...args], {
      cwd: work,
      env: { ...env, ...extra },
      encoding: "utf8",
    });
  const runs = () => readdirSync(root).filter((name) => name.startsWith("ran-"));
  return { work, git, commit, push, runs };
}

test("the pre-push hook is committed as executable", () => {
  const entry = execFileSync("git", ["ls-files", "-s", ".githooks/pre-push"], {
    cwd: repositoryRoot,
    encoding: "utf8",
  });
  assert.match(entry, /^100755 /);
});

test("the pre-push hook checks the current branch and stops a push that CI would reject", (t) => {
  const { work, commit, push, runs } = repository(t);
  const first = push(["feature"]);
  assert.equal(first.status, 0, first.stderr);
  assert.equal(runs().length, 1);
  assert.match(runs()[0], /-preflight$/);

  writeFileSync(join(work, "broken"), "");
  commit("feat: broken");
  assert.notEqual(push(["feature"]).status, 0);
  assert.equal(push(["--no-verify", "feature"]).status, 0);
});

test("the pre-push hook explains a worktree without the root tooling", (t) => {
  const { work, push, runs } = repository(t);
  rmSync(join(work, "node_modules"), { recursive: true });
  const result = push(["feature"]);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /root tooling is not installed/);
  assert.deepEqual(runs(), []);
});

test("the pre-push hook leaves deletions, tags, release proposals and workflows alone", (t) => {
  const { work, git, commit, push, runs } = repository(t);
  assert.equal(push(["--no-verify", "feature:old"]).status, 0);
  writeFileSync(join(work, "broken"), "");
  commit("feat: broken");
  git("tag", "v1");
  assert.equal(push(["--delete", "old"]).status, 0);
  assert.equal(push(["v1"]).status, 0);
  assert.equal(push(["feature:release/v1"]).status, 0);
  assert.equal(push(["feature:from-ci"], { CI: "true" }).status, 0);
  assert.deepEqual(runs(), []);
});
