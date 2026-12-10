import { lstatSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  applyVersionPlan,
  assertSha,
  git,
  lintCommitRange,
  nextVersion,
  parseVersion,
  readBlob,
  readBlobs,
  recommendVersion,
  synchronizeMirror,
  verifyMirrors,
  versionPaths,
} from "./version.mjs";
import { renderChangelog } from "./changelog.mjs";

const bootstrapVersion = "0.1.0-SNAPSHOT";

export function releaseBranch(version) {
  return "release/v" + parseVersion(version);
}

export function releaseNotesPath(version) {
  return ".changes/releases/v" + parseVersion(version) + ".md";
}

export function releaseBaseline(root, base, version) {
  assertSha(base);
  const history = git(root, "rev-list", "--first-parent", base).trim().split("\n");
  const tag = "v" + parseVersion(version);
  if (git(root, "tag", "--list", tag).trim() === tag) {
    const revision = git(root, "rev-parse", "--verify", "refs/tags/" + tag + "^{commit}").trim();
    if (!history.includes(revision) || verifyMirrors(root, revision) !== version) {
      throw new Error("Previous release tag is not a version-matching first-parent ancestor");
    }
    return revision;
  }
  if (version !== bootstrapVersion) throw new Error("Publish or recover the previous release before preparing another");
  return history.find((sha) => readBlob(root, sha, "VERSION", true) === null) ?? history.at(-1);
}

export async function planRelease(root, base) {
  const previous = verifyMirrors(root, base);
  const baseline = releaseBaseline(root, base, previous);
  await lintCommitRange(root, baseline, base);
  const messages = git(root, "log", "--no-merges", "--format=%B", "-z", baseline + ".." + base).split("\0");
  if (messages.at(-1) === "") messages.pop();
  const bump = await recommendVersion(messages);
  const version = nextVersion(previous, bump);
  const originals = readBlobs(root, base, versionPaths);
  const mirrors = versionPaths.map((path) => ({
    path,
    content: synchronizeMirror(path, originals.get(path), version),
  }));
  const path = releaseNotesPath(version);
  if (readBlob(root, base, path, true) !== null) throw new Error("Release notes already exist");
  const notes = { path, content: renderChangelog(root, baseline, base, version) };
  return { base, baseline, previous, version, bump, mirrors, notes };
}

export async function prepareRelease(root, base) {
  if (git(root, "rev-parse", "HEAD").trim() !== base || git(root, "status", "--porcelain").trim()) {
    throw new Error("Prepare Release requires a clean checkout of the exact base");
  }
  const plan = await planRelease(root, base);
  const target = join(root, plan.notes.path);
  for (const directory of [join(root, ".changes"), dirname(target)]) {
    try {
      if (!lstatSync(directory).isDirectory()) throw new Error("Expected a regular release notes directory");
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      mkdirSync(directory);
    }
  }
  try {
    lstatSync(target);
    throw new Error("Release notes already exist in the working tree");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  applyVersionPlan(root, { head: base, changes: plan.mirrors });
  writeFileSync(target, plan.notes.content, { flag: "wx" });
  return plan;
}

export async function verifyReleasePR(root, base, head, headRef) {
  assertSha(base);
  assertSha(head);
  if (git(root, "show", "-s", "--format=%P", head).trim() !== base) {
    throw new Error("Release PR must contain exactly one commit on the current next base");
  }
  const plan = await planRelease(root, base);
  if (headRef !== releaseBranch(plan.version)) throw new Error("Release branch does not match the calculated version");
  const subject = git(root, "show", "-s", "--format=%s", head).trim();
  if (subject !== "chore(release): prepare " + plan.version) throw new Error("Invalid Release PR commit subject");
  await lintCommitRange(root, base, head);
  const actual = git(root, "diff", "--name-only", "--no-renames", "-z", base, head).split("\0").filter(Boolean);
  const changes = [...plan.mirrors, plan.notes];
  const expected = changes.map(({ path }) => path);
  if (actual.length !== expected.length || actual.some((path) => !expected.includes(path))) {
    throw new Error("Release PR may change only version mirrors and its generated release notes");
  }
  const contents = readBlobs(root, head, expected);
  for (const { path, content } of changes) {
    if (contents.get(path) !== content) throw new Error("Release content differs from calculated plan: " + path);
  }
  verifyMirrors(root, head);
  return plan;
}

export async function verifyMergedRelease(root, base, head, merged, headRef) {
  for (const sha of [base, head, merged]) assertSha(sha);
  if (git(root, "show", "-s", "--format=%P", merged).trim() !== base + " " + head) {
    throw new Error("Expected the exact two-parent merge of the Release PR");
  }
  if (git(root, "rev-parse", head + "^{tree}") !== git(root, "rev-parse", merged + "^{tree}")) {
    throw new Error("Merge tree differs from the verified Release PR head");
  }
  return verifyReleasePR(root, base, head, headRef);
}
