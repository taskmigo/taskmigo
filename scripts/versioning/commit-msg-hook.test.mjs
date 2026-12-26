import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const repositoryRoot = fileURLToPath(new URL("../../", import.meta.url));
const installed = join(repositoryRoot, "node_modules");

function repository(t) {
  const root = mkdtempSync(join(tmpdir(), "taskmigo-hook-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  // Keep mise and user Git configuration out, so only the hook and commitlint decide.
  const env = {
    PATH: [dirname(process.execPath), "/usr/bin", "/bin"].join(delimiter),
    HOME: root,
    GIT_CONFIG_NOSYSTEM: "1",
  };
  const git = (...args) => execFileSync("git", args, { cwd: root, env, stdio: "pipe" });
  git("init", "--quiet");
  git("config", "user.name", "Hook Test");
  git("config", "user.email", "hook@example.invalid");
  mkdirSync(join(root, ".githooks"));
  copyFileSync(join(repositoryRoot, ".githooks/commit-msg"), join(root, ".githooks/commit-msg"));
  chmodSync(join(root, ".githooks/commit-msg"), 0o755);
  git("config", "core.hooksPath", ".githooks");
  const commit = (message) =>
    spawnSync("git", ["commit", "--allow-empty", "-m", message], { cwd: root, env, encoding: "utf8" });
  return { root, env, git, commit };
}

test("the commit-msg hook is committed as executable", () => {
  const entry = execFileSync("git", ["ls-files", "-s", ".githooks/commit-msg"], {
    cwd: repositoryRoot,
    encoding: "utf8",
  });
  assert.match(entry, /^100755 /);
});

test("the commit-msg hook blocks commits while commitlint is missing", (t) => {
  const { commit } = repository(t);
  const result = commit("feat: add a valid subject");
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /commitlint is not installed/);
});

test("the commit-msg hook applies the repository commitlint rules", { skip: !existsSync(installed) }, (t) => {
  const { root, commit } = repository(t);
  symlinkSync(installed, join(root, "node_modules"), "dir");
  copyFileSync(join(repositoryRoot, "commitlint.config.mjs"), join(root, "commitlint.config.mjs"));

  const accepted = commit("feat: add a valid subject");
  assert.equal(accepted.status, 0, accepted.stdout + accepted.stderr);
  assert.notEqual(commit("not a conventional message").status, 0);
  // A warning only, which --strict turns into a failure as CI does.
  assert.notEqual(commit("feat: add another subject\nbody without a blank line").status, 0);
  assert.equal(commit("fixup! feat: add a valid subject").status, 0);
});

test("the commit-msg hook skips clean and resumed merges", (t) => {
  // commitlint is absent here, so any message the hook does not skip fails.
  const { git } = repository(t);
  const commit = (message) => git("commit", "--quiet", "--allow-empty", "--no-verify", "-m", message);
  git("checkout", "--quiet", "-b", "main");
  commit("feat: base");
  git("checkout", "--quiet", "-b", "side");
  commit("feat: side");
  git("checkout", "--quiet", "main");
  commit("feat: main");

  git("merge", "--no-ff", "--no-edit", "side");
  git("reset", "--quiet", "--hard", "HEAD^");
  git("merge", "--no-ff", "--no-commit", "side");
  git("commit", "--no-edit");
});
