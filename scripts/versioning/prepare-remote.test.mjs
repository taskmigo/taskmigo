import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { ensureReleasePR } from "./prepare-remote.mjs";

function fixture(t) {
  const directory = mkdtempSync(join(tmpdir(), "taskmigo-release-remote-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const root = join(directory, "local");
  const remote = join(directory, "remote.git");
  mkdirSync(root);
  const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
  git("init", "-q");
  git("init", "-q", "--bare", remote);
  git("config", "user.name", "Test");
  git("config", "user.email", "test@example.invalid");
  git("remote", "add", "origin", remote);
  git("commit", "-q", "--allow-empty", "-m", "chore: initialize repository");
  const base = git("rev-parse", "HEAD");
  git("push", "-q", "origin", "HEAD:refs/heads/next");
  const branch = "release/v1.0.0-SNAPSHOT";
  const ref = "refs/heads/" + branch;
  const subject = "chore(release): prepare 1.0.0-SNAPSHOT";
  writeFileSync(join(root, "VERSION"), "1.0.0-SNAPSHOT\n");
  git("add", "VERSION");
  git("commit", "-q", "-m", subject);
  const candidate = git("rev-parse", "HEAD");
  const remoteHead = () => git("ls-remote", "--refs", "origin", ref).split(/\s+/)[0];
  const state = { policy: "true", pulls: [], creates: 0, warnings: [], failCreate: false };
  const url = "https://github.com/taskmigo/taskmigo/pull/123";
  const runGh = (...args) => {
    if (args[0] === "api") {
      if (state.policy === null) throw new Error("HTTP 403");
      return state.policy;
    }
    if (args[1] === "list") return JSON.stringify(state.pulls);
    assert.equal(args[1], "create");
    state.creates++;
    if (state.failCreate) throw new Error("PR creation denied");
    state.pulls.push({
      url,
      headRefOid: remoteHead(),
      headRefName: branch,
      baseRefName: "next",
      isCrossRepository: false,
    });
    return url;
  };
  const run = () =>
    ensureReleasePR({
      root,
      base,
      branch,
      bodyFile: join(directory, "pr.md"),
      repository: "taskmigo/taskmigo",
      runGh,
      warn: (warning) => state.warnings.push(warning),
    });
  const push = (sha = candidate) => git("push", "-q", "origin", sha + ":" + ref);
  const otherCommit = (parent, tree, message = subject) =>
    git("commit-tree", tree, "-p", parent, "-m", message, "-m", "Different commit metadata");
  return { git, base, candidate, branch, state, url, run, push, remoteHead, otherCommit, ref, subject };
}

test("first run creates the branch and PR; retry returns the existing PR", async (t) => {
  const f = fixture(t);
  assert.equal(await f.run(), f.url);
  assert.equal(f.remoteHead(), f.candidate);
  assert.equal(await f.run(), f.url);
  assert.equal(f.state.creates, 1);
  assert.equal(f.remoteHead(), f.candidate);
});

test("retry after PR creation failure reuses the existing branch even with different commit identity", async (t) => {
  const f = fixture(t);
  f.state.failCreate = true;
  await assert.rejects(f.run, /Release branch preserved.*settings\/actions/);
  const original = f.remoteHead();
  // A new run produces the same parent/tree/message with different committer metadata.
  f.git("commit", "--amend", "--no-edit", "--date=2001-01-01T00:00:00Z");
  assert.notEqual(f.git("rev-parse", "HEAD"), original);
  f.state.failCreate = false;
  assert.equal(await f.run(), f.url);
  assert.equal(f.remoteHead(), original);
  assert.equal(f.state.creates, 2);
});

test("different release tree, parent or message is never overwritten", async (t) => {
  const f = fixture(t);
  const tree = f.git("rev-parse", f.candidate + "^{tree}");
  const baseTree = f.git("rev-parse", f.base + "^{tree}");
  for (const sha of [
    f.git("commit-tree", baseTree, "-p", f.base, "-m", f.subject),
    f.git("commit-tree", tree, "-p", f.candidate, "-m", f.subject),
    f.otherCommit(f.base, tree),
  ]) {
    f.push(sha);
    await assert.rejects(f.run, /Existing release branch differs/);
    assert.equal(f.remoteHead(), sha);
    f.git("push", "-q", "origin", ":" + f.ref);
  }
  assert.equal(f.state.creates, 0);
});

test("disabled PR-creation policy fails before push; unreadable policy warns without blocking", async (t) => {
  const f = fixture(t);
  f.state.policy = "false";
  await assert.rejects(f.run, /Enable GitHub Actions/);
  assert.equal(f.remoteHead(), "");
  assert.equal(f.state.creates, 0);
  f.state.policy = null;
  assert.equal(await f.run(), f.url);
  assert.equal(f.state.warnings.length, 1);
});

test("a same-repository PR targeting the wrong branch or revision blocks retry", async (t) => {
  const f = fixture(t);
  f.push();
  f.state.pulls = [
    { url: f.url, headRefOid: f.candidate, headRefName: f.branch, baseRefName: "main", isCrossRepository: false },
  ];
  await assert.rejects(f.run, /Existing release PR does not match/);
  f.state.pulls[0].baseRefName = "next";
  f.state.pulls[0].headRefOid = f.base;
  await assert.rejects(f.run, /Existing release PR does not match/);
  assert.equal(f.state.creates, 0);
});

test("advanced next blocks a retry without changing the release branch", async (t) => {
  const f = fixture(t);
  f.push();
  f.git("push", "-q", "origin", f.candidate + ":refs/heads/next");
  await assert.rejects(f.run, /next advanced/);
  assert.equal(f.remoteHead(), f.candidate);
  assert.equal(f.state.creates, 0);
});

test("repository CLI exposes prepare-pr with required named arguments", () => {
  const cli = fileURLToPath(new URL("../cli.mjs", import.meta.url));
  const help = execFileSync(process.execPath, [cli, "version", "prepare-pr", "--help"], { encoding: "utf8" });
  for (const option of ["--base", "--head-ref", "--repository", "--body-file", "--refresh"]) {
    assert.ok(help.includes(option), "Missing CLI option " + option);
  }
  assert.throws(
    () => execFileSync(process.execPath, [cli, "version", "prepare-pr"], { encoding: "utf8", stdio: "pipe" }),
    /Missing required arguments/,
  );
});
