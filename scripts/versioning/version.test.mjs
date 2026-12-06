import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import {
  applyVersionPlan,
  nextVersion,
  planVersion,
  recommendVersion,
  synchronizeMirror,
  verifyMirrors,
  verifyMergedVersion,
  versionPaths,
} from "./version.mjs";

test("one maximum increment from conventional commits", async () => {
  assert.equal(await recommendVersion(["fix: correct bug", "feat: add filter", "docs: update guide"]), "minor");
  assert.equal(await recommendVersion(["ci: improve workflow", "chore: update tools"]), "patch");
  assert.equal(await recommendVersion(["feat!: replace endpoint", "fix: correct bug"]), "major");
  assert.equal(await recommendVersion(["fix: change API\n\nBREAKING CHANGE: old API removed"]), "major");
  await assert.rejects(recommendVersion(["unstructured message"]), /Commitlint rejected/);
  for (const message of ["fix: fix pipeline", "chore: update code", "fix: address feedback", "chore: wip"]) {
    await assert.rejects(recommendVersion([message]), /Commitlint rejected/);
  }
  assert.equal(await recommendVersion(["ci(version): verify committed version mirrors"]), "patch");
  await assert.rejects(recommendVersion(["fix: valid change", ""]), /Commitlint rejected/);
  await assert.rejects(recommendVersion([]), /No commits/);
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

test("plan is idempotent and a competing base requires rebase", async () => {
  const f = fixture();
  try {
    const head = f.commit("feat: add capability");
    const plan = await planVersion(f.root, f.base, head, "next");
    assert.equal(plan.version, "0.2.0-SNAPSHOT");
    assert.equal(plan.changes.length, versionPaths.length);
    for (const { path, content } of plan.changes) f.write(path, content);
    const synced = f.commit("chore(version): synchronize application version");
    assert.deepEqual((await planVersion(f.root, f.base, synced, "next")).changes, []);
    assert.equal(verifyMirrors(f.root, synced), "0.2.0-SNAPSHOT");
    f.write("client/package.json", '{\n  "version": "0.1.0-SNAPSHOT"\n}\n');
    const drift = f.commit("fix: exercise mirror drift");
    assert.throws(() => verifyMirrors(f.root, drift), /mirror differs/);
    f.git("checkout", "--detach", f.base);
    const advanced = f.commit("fix: competing change");
    await assert.rejects(planVersion(f.root, advanced, synced, "next"), /Base is not an ancestor/);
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

test("stacked PRs inherit the immediate base version through three levels and still lint", async () => {
  const f = fixture();
  try {
    f.write("parent.txt", "parent\n");
    const parentHead = f.commit("feat: introduce parent capability");
    const parentPlan = await planVersion(f.root, f.base, parentHead, "next");
    assert.equal(parentPlan.version, "0.2.0-SNAPSHOT");
    assert.equal(parentPlan.bump, "minor");
    for (const { path, content } of parentPlan.changes) f.write(path, content);
    const parent = f.commit("chore(version): synchronize application version");

    f.write("child.txt", "child\n");
    const child = f.commit("fix: correct child behavior");
    const childPlan = await planVersion(f.root, parent, child, "feature/parent");
    assert.equal(childPlan.version, "0.2.0-SNAPSHOT");
    assert.equal(childPlan.bump, null);
    assert.deepEqual(childPlan.changes, []);

    const grandchild = f.commit("feat!: change downstream contract");
    const grandchildPlan = await planVersion(f.root, child, grandchild, "feature/child");
    assert.equal(grandchildPlan.version, "0.2.0-SNAPSHOT");
    assert.equal(grandchildPlan.bump, null);
    assert.deepEqual(grandchildPlan.changes, []);

    // An old manually bumped stacked head must be synchronized back to the base.
    f.write("VERSION", "1.0.0-SNAPSHOT\n");
    const drift = f.commit("chore: exercise stale stacked version");
    const correction = await planVersion(f.root, child, drift, "feature/child");
    assert.equal(correction.version, "0.2.0-SNAPSHOT");
    assert.deepEqual(correction.changes, [{ path: "VERSION", content: "0.2.0-SNAPSHOT\n" }]);
    for (const { path, content } of correction.changes) f.write(path, content);
    const corrected = f.commit("chore(version): synchronize application version");
    assert.deepEqual((await planVersion(f.root, child, corrected, "feature/child")).changes, []);

    const invalid = f.commit("not a conventional commit");
    await assert.rejects(planVersion(f.root, child, invalid, "feature/child"), /Commitlint rejected/);
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test("retarget after a parent squash requires rebase and bumps only child commits", async () => {
  const f = fixture();
  try {
    f.write("parent.txt", "parent\n");
    const parentHead = f.commit("feat!: change parent contract");
    const parentPlan = await planVersion(f.root, f.base, parentHead, "next");
    assert.equal(parentPlan.version, "1.0.0-SNAPSHOT");
    for (const { path, content } of parentPlan.changes) f.write(path, content);
    const parent = f.commit("chore(version): synchronize application version");

    f.git("checkout", "-b", "child");
    f.write("child.txt", "child\n");
    const child = f.commit("fix: correct child behavior");
    assert.deepEqual((await planVersion(f.root, parent, child, "feature/parent")).changes, []);

    f.git("checkout", "--detach", f.base);
    f.git("merge", "--squash", parent);
    const mergedParent = f.commit("Merge parent by squash");
    assert.notEqual(parent, mergedParent);
    await assert.rejects(planVersion(f.root, mergedParent, child, "next"), /Base is not an ancestor/);

    f.git("rebase", "--onto", mergedParent, parent, "child");
    const rebased = f.git("rev-parse", "HEAD");
    assert.equal(f.git("log", "--format=%s", mergedParent + ".." + rebased), "fix: correct child behavior");
    const plan = await planVersion(f.root, mergedParent, rebased, "next");
    assert.equal(plan.version, "1.0.1-SNAPSHOT");
    assert.equal(plan.bump, "patch");
    assert.equal(plan.changes.length, versionPaths.length);
    for (const { path, content } of plan.changes) f.write(path, content);
    const synced = f.commit("chore(version): synchronize application version");
    assert.deepEqual((await planVersion(f.root, mergedParent, synced, "next")).changes, []);
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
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

test("local synchronization refuses the wrong HEAD, dirty mirrors and symbolic links before writing", async () => {
  const f = fixture();
  try {
    const head = f.commit("feat: add capability");
    const plan = await planVersion(f.root, f.base, head, "next");
    f.git("checkout", "--detach", f.base);
    assert.throws(() => applyVersionPlan(f.root, plan), /checkout HEAD differs/);
    f.git("checkout", "--detach", head);

    const path = "client/package.json";
    const original = readFileSync(join(f.root, path), "utf8");
    f.write(path, original + "\n");
    assert.throws(() => applyVersionPlan(f.root, plan), /Working tree differs/);
    assert.equal(readFileSync(join(f.root, "VERSION"), "utf8"), "0.1.0-SNAPSHOT\n");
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
    assert.equal(readFileSync(join(f.root, "VERSION"), "utf8"), "0.2.0-SNAPSHOT\n");
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test("release proof recomputes the exact PR increment and rejects stale or different squash trees", async () => {
  const f = fixture();
  try {
    f.write("feature.txt", "new capability\n");
    const head = f.commit("feat: add capability");
    f.git("checkout", "--detach", f.base);
    f.git("merge", "--squash", head);
    const unbumped = f.commit("Merge feature");
    assert.equal(verifyMirrors(f.root, unbumped), "0.1.0-SNAPSHOT");
    await assert.rejects(verifyMergedVersion(f.root, f.base, head, unbumped), /Expected 0.2.0-SNAPSHOT/);

    f.git("checkout", "--detach", head);
    const plan = await planVersion(f.root, f.base, head, "next");
    applyVersionPlan(f.root, plan);
    const synced = f.commit("chore(version): synchronize application version");
    f.git("checkout", "--detach", f.base);
    f.git("merge", "--squash", synced);
    const merged = f.commit("Merge feature");
    assert.equal(await verifyMergedVersion(f.root, f.base, synced, merged), "0.2.0-SNAPSHOT");
    await assert.rejects(verifyMergedVersion(f.root, head, synced, merged), /exact squash merge parent/);

    f.git("checkout", "--detach", f.base);
    f.git("merge", "--squash", synced);
    f.write("unexpected.txt", "not reviewed\n");
    const altered = f.commit("Merge altered feature");
    await assert.rejects(verifyMergedVersion(f.root, f.base, synced, altered), /tree differs/);

    f.git("checkout", "--detach", f.base);
    const advanced = f.commit("fix: competing integration");
    f.git("merge", "--squash", synced);
    const stale = f.commit("Merge stale feature");
    await assert.rejects(verifyMergedVersion(f.root, advanced, synced, stale), /Base is not an ancestor/);
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});
