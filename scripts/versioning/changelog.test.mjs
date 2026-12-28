import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { configPath, createFragment, renderChangelog, renderPRChangelog } from "./changelog.mjs";

function fixture() {
  const root = mkdtempSync(join(tmpdir(), "taskmigo-changelog-"));
  const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
  git("init", "-q");
  git("config", "user.name", "Test");
  git("config", "user.email", "test@example.invalid");
  copyFileSync(configPath, join(root, ".changie.yaml"));
  mkdirSync(join(root, ".changes/fragments"), { recursive: true });
  writeFileSync(join(root, "VERSION"), "0.2.0-SNAPSHOT\n");
  const commit = (message) => {
    git("add", ".");
    git("commit", "-q", "--allow-empty", "-m", message);
    return git("rev-parse", "HEAD");
  };
  const add = (kind, body) =>
    execFileSync("changie", ["new", "--interactive=false", "--kind", kind, "--body", body], {
      cwd: root,
      env: { ...process.env, CHANGIE_CONFIG_PATH: join(root, ".changie.yaml") },
    });
  const base = commit("Plain initial commit");
  return { root, git, commit, add, base };
}

test("native Changie authoring and batching isolate stacked PRs and squash releases", () => {
  const f = fixture();
  try {
    f.add("maintenance", "Historical change must not be repeated.");
    const history = f.commit("Plain earlier release");
    f.add("added", "Parent capability is now available.");
    const parent = f.commit("Plain parent commit");
    f.add("fixed", "Child behavior is now corrected.");
    f.add("breaking", "Migrate the child contract before upgrading.");
    const child = f.commit("Plain child commit");
    const parentNotes = renderChangelog(f.root, history, parent);
    assert.match(parentNotes, /Parent capability is now available/);
    assert.doesNotMatch(parentNotes, /Historical change/);
    const childNotes = renderChangelog(f.root, parent, child);
    assert.match(childNotes, /v0\.2\.0-SNAPSHOT/);
    assert.match(childNotes, /Breaking Changes/);
    assert.match(childNotes, /Bug Fixes/);
    assert.match(childNotes, /Child behavior is now corrected/);
    assert.doesNotMatch(childNotes, /Historical change|Parent capability|Plain child commit/);

    f.git("checkout", "--detach", parent);
    f.git("merge", "--squash", child);
    const merged = f.commit("Plain sentence case squash title");
    assert.equal(renderChangelog(f.root, parent, merged), childNotes);
    assert.equal(renderChangelog(f.root, parent, merged), childNotes);
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test("missing, malformed, empty and modified inherited changelog fragments fail closed", () => {
  const f = fixture();
  try {
    const empty = f.commit("No fragment");
    assert.throws(() => renderChangelog(f.root, f.base, empty), /Add at least one/);
    const path = join(f.root, ".changes/fragments/example.yaml");
    writeFileSync(path, "kind: not-a-real-kind\nbody: A nonempty entry\n");
    const badKind = f.commit("Invalid kind");
    assert.throws(() => renderChangelog(f.root, empty, badKind));
    writeFileSync(path, "kind: fixed\nbody: '   '\n");
    const blank = f.commit("Empty summary");
    assert.throws(() => renderChangelog(f.root, empty, blank));
    writeFileSync(path, "kind: fixed\nbody: A useful changelog entry.\ntime: 2026-12-06T00:00:00Z\n");
    const valid = f.commit("Valid entry");
    assert.match(renderChangelog(f.root, empty, valid), /A useful changelog entry/);
    writeFileSync(path, "kind: fixed\nbody: Rewritten history.\n");
    const rewritten = f.commit("Rewrite inherited fragment");
    assert.throws(() => renderChangelog(f.root, valid, rewritten), /immutable/);
    rmSync(path);
    const deleted = f.commit("Delete inherited fragment");
    assert.throws(() => renderChangelog(f.root, valid, deleted), /immutable/);
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test("ordinary PRs require one new fragment while cumulative ranges retain all entries", () => {
  const f = fixture();
  try {
    const empty = f.commit("No fragment");
    assert.throws(() => renderPRChangelog(f.root, f.base, empty), /exactly one.*found 0/);
    f.add("added", "Parent capability.");
    const parent = f.commit("Parent change");
    f.add("fixed", "Child correction.");
    const child = f.commit("Child change");
    assert.match(renderPRChangelog(f.root, f.base, parent), /Parent capability/);
    const childNotes = renderPRChangelog(f.root, parent, child);
    assert.match(childNotes, /Child correction/);
    assert.doesNotMatch(childNotes, /Parent capability/);
    assert.throws(() => renderPRChangelog(f.root, f.base, child), /exactly one.*found 2/);
    const cumulative = renderChangelog(f.root, f.base, child, "0.3.0-SNAPSHOT");
    assert.match(cumulative, /Parent capability/);
    assert.match(cumulative, /Child correction/);
    assert.match(cumulative, /v0\.3\.0-SNAPSHOT/);
    f.git("checkout", "--detach", parent);
    f.git("merge", "--no-ff", child, "-m", "Merge reviewed child");
    assert.match(renderPRChangelog(f.root, parent, f.git("rev-parse", "HEAD")), /Child correction/);
    const inherited = f.git("ls-tree", "-r", "--name-only", parent, "--", ".changes/fragments");
    rmSync(join(f.root, inherited));
    const deleted = f.commit("Delete inherited fragment");
    assert.throws(() => renderPRChangelog(f.root, parent, deleted), /immutable/);
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test("native Changie preserves multiline bodies in PR and release Markdown", () => {
  const f = fixture();
  try {
    f.add("added", "Added configurable ordering.\n\n- Preferences persist.\n- Temporary overrides are supported.");
    const head = f.commit("Multiline change");
    const expected =
      /- Added configurable ordering\.\n[ \t]*\n  - Preferences persist\.\n  - Temporary overrides are supported\./;
    assert.match(renderPRChangelog(f.root, f.base, head), expected);
    assert.match(renderChangelog(f.root, f.base, head), expected);
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});

test("an authored fragment starts as the YAML check requires, and still renders", () => {
  const f = fixture();
  try {
    f.add("maintenance", "An earlier fragment without a document start.");
    const base = f.commit("Plain earlier change");
    createFragment(f.root, ["--interactive=false", "--kind", "fixed", "--body", "First line.\n\n- A detail."]);
    const directory = join(f.root, ".changes/fragments");
    const fragments = readdirSync(directory).map((name) => readFileSync(join(directory, name), "utf8"));
    assert.equal(fragments.length, 2);
    assert.equal(fragments.filter((fragment) => /^---\n(?!---)/.test(fragment)).length, 1);
    assert.equal(f.git("diff", "--name-only"), "", "an inherited fragment is immutable");
    assert.match(renderPRChangelog(f.root, base, f.commit("Plain change")), /First line\.\n {2}\n {2}- A detail\./);
  } finally {
    rmSync(f.root, { recursive: true, force: true });
  }
});
