import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  applyVersionPlan,
  lintCommitRange,
  lintedCommitMessages,
  nextVersion,
  planVersion,
  readBlobs,
  recommendVersion,
  synchronizeMirror,
  verifyMirrors,
  versionPaths,
} from "./version.mjs";
import { planRelease, prepareRelease, verifyMergedRelease, verifyReleasePR } from "./release-plan.mjs";
import { ensureReleasePR } from "./prepare-remote.mjs";

test("one maximum increment from conventional commits", async () => {
  assert.equal(await recommendVersion(["fix: correct bug", "feat: add filter", "docs: update guide"]), "minor");
  assert.equal(await recommendVersion(["ci: improve workflow", "chore: update tools"]), "patch");
  assert.equal(await recommendVersion(["feat!: replace endpoint", "fix: correct bug"]), "major");
  assert.equal(await recommendVersion(["fix: change API\n\nBREAKING CHANGE: old API removed"]), "major");
  assert.equal(await recommendVersion(["ci(version): verify committed version mirrors"]), "patch");
  await assert.rejects(recommendVersion([]), /No non-merge commits/);
});

test("commit validation rejects nonconventional and vague subjects", async () => {
  const f = fixture();
  try {
    for (const message of [
      "unstructured message",
      "fix: fix pipeline",
      "chore: update code",
      "fix: address feedback",
      "chore: wip",
    ]) {
      f.git("checkout", "--detach", f.base);
      const head = f.commit(message);
      await assert.rejects(() => lintCommitRange(f.root, f.base, head), /Commitlint rejected/);
    }
    f.git("checkout", "--detach", f.base);
    const head = f.commit("ci(version): verify committed version mirrors");
    assert.equal(await lintCommitRange(f.root, f.base, head), 1);
    f.git("commit", "--allow-empty", "--allow-empty-message", "-m", "");
    await assert.rejects(() => lintCommitRange(f.root, head, f.git("rev-parse", "HEAD")), /Commitlint rejected/);
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test("commit validation preserves strict CLI warning handling and multiline parsing", async () => {
  const f = fixture();
  const root = fileURLToPath(new URL("../../", import.meta.url));
  try {
    const cases = [
      { message: "feat!: replace API\n\nBREAKING CHANGE: old API removed", status: 0 },
      { message: "fix: correct request validation\nDescribe the corrected validation.", status: 2 },
      { message: "fix: fix pipeline", status: 3 },
    ];
    for (const { message, status } of cases) {
      f.git("checkout", "--detach", f.base);
      const head = f.commit(message);
      const cli = spawnSync(
        process.execPath,
        [
          join(root, "node_modules", "@commitlint", "cli", "cli.js"),
          "--config",
          join(root, "commitlint.config.mjs"),
          "--strict",
        ],
        { cwd: root, input: message, encoding: "utf8" },
      );
      if (cli.error) throw cli.error;
      assert.equal(cli.status, status, cli.stdout + cli.stderr);
      if (status === 0) {
        assert.equal(await lintCommitRange(f.root, f.base, head), 1);
      } else {
        await assert.rejects(
          () => lintCommitRange(f.root, f.base, head),
          new RegExp("Commit " + head + ": Commitlint rejected"),
        );
      }
    }
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test("validated release messages preserve exact non-merge history and breaking-change bodies", async () => {
  const f = fixture();
  try {
    f.git("checkout", "-b", "feature");
    const breaking = f.commit("feat!: replace API\n\nBREAKING CHANGE: old API removed");
    f.git("checkout", "--detach", f.base);
    f.git("merge", "--no-ff", breaking, "-m", "Integrate feature PR");
    const head = f.commit("fix: correct another behavior");
    const expected = f.git("log", "--no-merges", "--format=%B", "-z", f.base + ".." + head).split("\0");
    if (expected.at(-1) === "") expected.pop();
    const messages = await lintedCommitMessages(f.root, f.base, head);
    assert.deepEqual(messages, expected);
    assert.equal(await recommendVersion(messages), "major");
    assert.deepEqual(await lintedCommitMessages(f.root, head, head), []);
    const invalid = f.commit("fix: fix pipeline");
    await assert.rejects(() => lintedCommitMessages(f.root, f.base, invalid), new RegExp("Commit " + invalid));
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test("snapshot increments are numeric and do not publish stable", () => {
  assert.equal(nextVersion("0.1.0-SNAPSHOT", "patch"), "0.1.1-SNAPSHOT");
  assert.equal(nextVersion("0.1.0-SNAPSHOT", "minor"), "0.2.0-SNAPSHOT");
  assert.equal(nextVersion("0.1.0-SNAPSHOT", "major"), "1.0.0-SNAPSHOT");
  assert.equal(nextVersion("1.2.3", "patch"), "1.2.4");
  assert.equal(nextVersion(null, "patch"), "0.1.0-SNAPSHOT");
  assert.throws(() => nextVersion("1.0.0-beta", "minor"), /Invalid/);
});

function fixture() {
  const root = mkdtempSync(join(tmpdir(), "taskmigo-version-"));
  const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
  git("init", "-q");
  git("config", "user.name", "Test");
  git("config", "user.email", "test@example.invalid");
  const write = (path, text) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  const commit = (message) => {
    git("add", ".");
    git("commit", "-q", "--allow-empty", "-m", message);
    return git("rev-parse", "HEAD");
  };
  for (const path of versionPaths) {
    const content =
      path === "VERSION"
        ? "0.1.0-SNAPSHOT\n"
        : path.endsWith(".kts")
          ? '    version = "0.1.0-SNAPSHOT"\n'
          : path.endsWith(".yaml")
            ? "version: 0.8.0\nappVersion: 0.1.0-SNAPSHOT\n"
            : '{\n  "name": "fixture",\n  "version": "0.1.0-SNAPSHOT"\n}\n';
    write(path, content);
  }
  const base = commit("chore: initialize fixture");
  return { root, git, write, commit, base };
}

test("batch reads preserve committed blob bytes and reject invalid file modes", () => {
  const f = fixture();
  try {
    const paths = ["text.txt", "duplicate.txt", "empty.txt", "missing.txt"];
    const text = "Tiếng Việt\n日本語\0\n";
    f.write(paths[0], text);
    f.write(paths[1], text);
    f.write(paths[2], "");
    const head = f.commit("test: create batch read fixture");
    f.write(paths[0], "Uncommitted change");
    assert.deepEqual(
      readBlobs(f.root, head, paths, ["missing.txt"]),
      new Map([
        ["missing.txt", null],
        ["text.txt", text],
        ["duplicate.txt", text],
        ["empty.txt", ""],
      ]),
    );
    assert.throws(() => readBlobs(f.root, head, paths), /Expected a regular version file: missing.txt/);
    assert.throws(() => readBlobs(f.root, "HEAD", paths), /Expected an immutable commit SHA/);
    assert.throws(() => readBlobs(f.root, head, ["client"], ["client"]), /Expected a regular version file: client/);
    f.git("update-index", "--chmod=+x", "empty.txt");
    f.git("commit", "-m", "test: mark fixture executable");
    const executable = f.git("rev-parse", "HEAD");
    assert.throws(() => readBlobs(f.root, executable, ["empty.txt"]), /Expected a regular version file: empty.txt/);
    if (process.platform !== "win32") {
      symlinkSync("text.txt", join(f.root, "link.txt"));
      const linked = f.commit("test: create symbolic link fixture");
      assert.throws(() => readBlobs(f.root, linked, ["link.txt"]), /Expected a regular version file: link.txt/);
    }
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test("ordinary and stacked PRs inherit the base version even for breaking changes", async () => {
  const f = fixture();
  try {
    const head = f.commit("feat!: introduce a breaking feature");
    for (const baseRef of ["next", "feature/parent"]) {
      const plan = await planVersion(f.root, f.base, head, baseRef);
      assert.equal(plan.version, "0.1.0-SNAPSHOT");
      assert.equal(plan.bump, null);
      assert.deepEqual(plan.changes, []);
    }
    f.write("VERSION", "1.0.0-SNAPSHOT\n");
    const drift = f.commit("chore: exercise version drift");
    const plan = await planVersion(f.root, f.base, drift, "next");
    assert.deepEqual(plan.changes, [{ path: "VERSION", content: "0.1.0-SNAPSHOT\n" }]);
    assert.throws(() => verifyMirrors(f.root, drift), /mirror differs/);
    applyVersionPlan(f.root, plan);
    assert.equal(readFileSync(join(f.root, "VERSION"), "utf8"), "0.1.0-SNAPSHOT\n");
    f.commit("chore: restore inherited version mirrors");
    f.git("checkout", "--detach", f.base);
    const advanced = f.commit("fix: competing integration");
    await assert.rejects(planVersion(f.root, advanced, drift, "next"), /Base is not an ancestor/);
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test("chart version remains independent", () => {
  assert.equal(
    synchronizeMirror("helm/taskmigo/Chart.yaml", "version: 0.8.0\nappVersion: 0.1.0-SNAPSHOT\n", "0.2.0-SNAPSHOT"),
    "version: 0.8.0\nappVersion: 0.2.0-SNAPSHOT\n",
  );
});

test("unversioned bases bootstrap only when targeting next", async () => {
  const f = fixture();
  try {
    rmSync(join(f.root, "VERSION"));
    const base = f.commit("chore: exercise unversioned base");
    const head = f.commit("feat: add capability");
    await assert.rejects(planVersion(f.root, base, head, "feature/parent"), /Stacked PR base has no VERSION/);
    await assert.rejects(planVersion(f.root, base, head), /Expected the actual PR base branch/);
    const plan = await planVersion(f.root, base, head, "next");
    assert.equal(plan.version, "0.1.0-SNAPSHOT");
    assert.deepEqual(plan.changes, [{ path: "VERSION", content: "0.1.0-SNAPSHOT\n" }]);
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test("ordinary PRs cannot change release notes or bypass original commit linting", async () => {
  const f = fixture();
  try {
    f.write(".changes/releases/v0.2.0-SNAPSHOT.md", "Unauthorized release notes\n");
    const head = f.commit("feat: add capability");
    await assert.rejects(planVersion(f.root, f.base, head, "next"), /Only a dedicated Release PR/);
    const invalid = f.commit("not a conventional commit");
    await assert.rejects(planVersion(f.root, head, invalid, "next"), /Commitlint rejected/);
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test("local synchronization refuses the wrong HEAD, dirty mirrors and symbolic links before writing", async () => {
  const f = fixture();
  try {
    f.write("VERSION", "0.2.0-SNAPSHOT\n");
    f.write("client/package.json", '{\n  "version": "0.2.0-SNAPSHOT"\n}\n');
    const head = f.commit("feat: exercise mirror drift");
    const plan = await planVersion(f.root, f.base, head, "next");
    f.git("checkout", "--detach", f.base);
    assert.throws(() => applyVersionPlan(f.root, plan), /checkout HEAD differs/);
    f.git("checkout", "--detach", head);
    const path = "client/package.json";
    const original = readFileSync(join(f.root, path), "utf8");
    f.write(path, original + "\n");
    assert.throws(() => applyVersionPlan(f.root, plan), /Working tree differs/);
    f.write(path, original);
    if (process.platform !== "win32") {
      f.write("outside.json", original);
      rmSync(join(f.root, path));
      symlinkSync(join(f.root, "outside.json"), join(f.root, path));
      assert.throws(() => applyVersionPlan(f.root, plan), /regular working mirror/);
      assert.equal(readFileSync(join(f.root, "outside.json"), "utf8"), original);
      rmSync(join(f.root, path));
      f.write(path, original);
    }
    applyVersionPlan(f.root, plan);
    assert.equal(readFileSync(join(f.root, "VERSION"), "utf8"), "0.1.0-SNAPSHOT\n");
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

function fragment(f, kind, name, body) {
  f.write(
    ".changes/fragments/" + kind + "-" + name + ".yaml",
    "kind: " + kind + "\nbody: " + body + "\ntime: 2026-12-06T00:00:00Z\n",
  );
}

test("release aggregates original commits across merges and verifies the exact release tree", async () => {
  const f = fixture();
  try {
    f.git("checkout", "-b", "feature");
    fragment(f, "added", "feature", "Add a useful feature.");
    f.commit("feat: add useful feature");
    f.git("checkout", "--detach", f.base);
    f.git("merge", "--no-ff", "feature", "-m", "feat(integration)!: integrate the feature branch");
    const featureMerge = f.git("rev-parse", "HEAD");
    f.git("checkout", "-b", "fix");
    fragment(f, "fixed", "fix", "Correct a useful feature.");
    f.commit("fix: correct useful feature");
    f.git("checkout", "--detach", featureMerge);
    f.git("merge", "--no-ff", "fix", "-m", "Integrate correction PR");
    const base = f.git("rev-parse", "HEAD");
    assert.equal(verifyMirrors(f.root, base), "0.1.0-SNAPSHOT");
    const plan = await prepareRelease(f.root, base);
    assert.equal(plan.version, "0.2.0-SNAPSHOT");
    assert.match(plan.notes.content, /Add a useful feature/);
    assert.match(plan.notes.content, /Correct a useful feature/);
    const head = f.commit("chore(release): prepare 0.2.0-SNAPSHOT");
    const branch = "release/v0.2.0-SNAPSHOT";
    assert.equal((await verifyReleasePR(f.root, base, head, branch)).version, plan.version);
    await assert.rejects(verifyReleasePR(f.root, base, head, "feature/not-release"), /branch does not match/);
    f.git("checkout", "--detach", base);
    f.git("merge", "--no-ff", head, "-m", "Merge Release PR");
    const merged = f.git("rev-parse", "HEAD");
    assert.equal((await verifyMergedRelease(f.root, base, head, merged, branch)).version, plan.version);
    assert.equal(await lintCommitRange(f.root, head, merged), 0);
    f.write("unreviewed.txt", "Unexpected merge content");
    f.git("add", ".");
    f.git("commit", "--amend", "--no-edit");
    const differentTree = f.git("rev-parse", "HEAD");
    await assert.rejects(verifyMergedRelease(f.root, base, head, differentTree, branch), /Merge tree differs/);
    f.git("checkout", "--detach", merged);
    await assert.rejects(verifyMergedRelease(f.root, base, head, head, branch), /two-parent merge/);
    await assert.rejects(planRelease(f.root, merged), /Publish or recover/);
    f.git("tag", "v0.2.0-SNAPSHOT", merged);
    fragment(f, "breaking", "contract", "Replace an incompatible contract.");
    const next = f.commit("feat!: replace incompatible contract");
    const nextPlan = await planRelease(f.root, next);
    assert.equal(nextPlan.version, "1.0.0-SNAPSHOT");
    assert.match(nextPlan.notes.content, /Replace an incompatible contract/);
    assert.doesNotMatch(nextPlan.notes.content, /Add a useful feature/);
    assert.doesNotMatch(nextPlan.notes.content, /Correct a useful feature/);
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test("release PR rejects extra product edits, stale bases and modified notes", async () => {
  const f = fixture();
  try {
    fragment(f, "fixed", "change", "Correct a useful behavior.");
    const base = f.commit("fix: correct useful behavior");
    const plan = await prepareRelease(f.root, base);
    const branch = "release/v" + plan.version;
    f.write(plan.notes.path, "Incomplete notes\n");
    const wrongNotes = f.commit("chore(release): prepare " + plan.version);
    await assert.rejects(verifyReleasePR(f.root, base, wrongNotes, branch), /content differs/);
    f.git("checkout", "--detach", base);
    await prepareRelease(f.root, base);
    f.write("unrelated.txt", "Not release metadata\n");
    const extra = f.commit("chore(release): prepare " + plan.version);
    await assert.rejects(verifyReleasePR(f.root, base, extra, branch), /only version mirrors/);
    f.git("checkout", "--detach", base);
    const stale = f.commit("fix: competing integration");
    await assert.rejects(verifyReleasePR(f.root, stale, extra, branch), /exactly one commit/);
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test("merge messages are exempt from lint and severity but internal PR merges are rejected", async () => {
  const f = fixture();
  try {
    f.git("checkout", "-b", "feature");
    fragment(f, "fixed", "merge-message", "Correct a useful behavior.");
    f.commit("fix: correct a useful behavior");
    f.git("checkout", "--detach", f.base);
    f.git("merge", "--no-ff", "feature", "-m", "Integrate feature PR");
    const merged = f.git("rev-parse", "HEAD");
    assert.equal(await lintCommitRange(f.root, f.base, merged), 1);
    await assert.rejects(planVersion(f.root, f.base, merged, "next"), /PR history must be linear/);
    assert.equal((await planRelease(f.root, merged)).version, "0.1.1-SNAPSHOT");

    f.git("commit", "--amend", "-m", "chore(merge): update code");
    const vague = f.git("rev-parse", "HEAD");
    assert.equal(await lintCommitRange(f.root, f.base, vague), 1);
    await assert.rejects(planVersion(f.root, f.base, vague, "feature/parent"), /PR history must be linear/);

    f.git("commit", "--amend", "-m", "feat(integration)!: integrate the correction branch");
    const valid = f.git("rev-parse", "HEAD");
    assert.equal(await lintCommitRange(f.root, f.base, valid), 1);
    for (const baseRef of ["next", "feature/parent"]) {
      await assert.rejects(planVersion(f.root, f.base, valid, baseRef), /PR history must be linear/);
    }
    assert.equal((await planRelease(f.root, valid)).version, "0.1.1-SNAPSHOT");

    const rebased = f.git("rev-parse", "feature");
    assert.equal((await planVersion(f.root, f.base, rebased, "next")).version, "0.1.0-SNAPSHOT");
    f.git("checkout", "--detach", valid);
    const followUp = f.commit("fix: correct another behavior");
    assert.equal((await planVersion(f.root, valid, followUp, "next")).version, "0.1.0-SNAPSHOT");
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test("invalid non-merge commits cannot escape lint through integration merges", async () => {
  const f = fixture();
  try {
    f.git("checkout", "-b", "feature");
    fragment(f, "fixed", "invalid-message", "Correct a useful behavior.");
    const invalid = f.commit("Merge feature PR");
    f.git("checkout", "--detach", f.base);
    f.git("merge", "--no-ff", "feature", "-m", "Integrate feature PR");
    const merged = f.git("rev-parse", "HEAD");
    await assert.rejects(
      () => lintCommitRange(f.root, f.base, merged),
      new RegExp("Commit " + invalid + ": Commitlint rejected"),
    );
    await assert.rejects(planRelease(f.root, merged), /Commitlint rejected/);
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test("an empty ordinary PR range remains invalid", async () => {
  const f = fixture();
  try {
    assert.equal(await lintCommitRange(f.root, f.base, f.base), 0);
    await assert.rejects(planVersion(f.root, f.base, f.base, "next"), /Expected a nonempty commit range/);
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test("refresh replaces only an intact stale release proposal without an open PR or tag", async () => {
  const f = fixture();
  const remote = mkdtempSync(join(tmpdir(), "taskmigo-refresh-"));
  try {
    f.git("init", "--bare", remote);
    f.git("remote", "add", "origin", remote);
    fragment(f, "fixed", "first", "Correct the first behavior.");
    const oldBase = f.commit("fix: correct first behavior");
    const oldPlan = await prepareRelease(f.root, oldBase);
    const branch = "release/v" + oldPlan.version;
    const ref = "refs/heads/" + branch;
    const subject = "chore(release): prepare " + oldPlan.version;
    const oldHead = f.commit(subject);
    f.git("push", "origin", oldHead + ":" + ref);
    f.git("checkout", "--detach", oldBase);
    fragment(f, "fixed", "second", "Correct another behavior.");
    const base = f.commit("fix: correct another behavior");
    f.git("push", "origin", base + ":refs/heads/next");
    const plan = await prepareRelease(f.root, base);
    assert.equal(plan.version, oldPlan.version);
    const candidate = f.commit(subject);
    const remoteHead = () => f.git("ls-remote", "--refs", "origin", ref).split(/\s+/)[0];
    const url = "https://github.com/taskmigo/taskmigo/pull/123";
    const pulls = [];
    let creates = 0;
    let onPolicyCheck = () => {};
    const runGh = (...args) => {
      if (args[0] === "api") {
        onPolicyCheck();
        return "true";
      }
      if (args[1] === "list") return JSON.stringify(pulls);
      assert.equal(args[1], "create");
      creates++;
      pulls.push({
        url,
        headRefOid: remoteHead(),
        headRefName: branch,
        baseRefName: "next",
        isCrossRepository: false,
      });
      return url;
    };
    const run = (refresh = false) =>
      ensureReleasePR({
        root: f.root,
        base,
        branch,
        bodyFile: "pr.md",
        repository: "taskmigo/taskmigo",
        refresh,
        runGh,
      });

    await assert.rejects(run(), /Existing release branch differs/);
    assert.equal(remoteHead(), oldHead);
    pulls.push({ url, headRefOid: oldHead, headRefName: branch, baseRefName: "next", isCrossRepository: false });
    await assert.rejects(run(true), /open PR/);
    assert.equal(remoteHead(), oldHead);
    pulls.pop();

    f.git("tag", "v" + plan.version, oldHead);
    f.git("push", "origin", "refs/tags/v" + plan.version);
    await assert.rejects(run(true), /published release version/);
    assert.equal(remoteHead(), oldHead);
    f.git("push", "origin", ":refs/tags/v" + plan.version);
    f.git("tag", "-d", "v" + plan.version);

    f.git("checkout", "--detach", oldHead);
    f.write(oldPlan.notes.path, "Tampered release notes\n");
    f.git("add", ".");
    f.git("commit", "--amend", "--no-edit");
    const tampered = f.git("rev-parse", "HEAD");
    f.git("push", "--force-with-lease=" + ref + ":" + oldHead, "origin", tampered + ":" + ref);
    f.git("checkout", "--detach", candidate);
    await assert.rejects(run(true), /content differs/);
    assert.equal(remoteHead(), tampered);
    f.git("push", "--force-with-lease=" + ref + ":" + tampered, "origin", oldHead + ":" + ref);

    onPolicyCheck = () => {
      f.git("push", "--force-with-lease=" + ref + ":" + oldHead, "origin", tampered + ":" + ref);
    };
    await assert.rejects(run(true), /changed concurrently/);
    assert.equal(remoteHead(), tampered);
    f.git("push", "--force-with-lease=" + ref + ":" + tampered, "origin", oldHead + ":" + ref);
    onPolicyCheck = () => {};

    assert.equal(await run(true), url);
    assert.equal(remoteHead(), candidate);
    assert.equal(await run(true), url);
    assert.equal(await run(), url);
    assert.equal(creates, 1);
  } finally {
    rmSync(f.root, { recursive: true, force: true });
    rmSync(remote, { recursive: true, force: true });
  }
});
