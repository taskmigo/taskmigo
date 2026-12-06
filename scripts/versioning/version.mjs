import { execFileSync, spawnSync } from "node:child_process";
import { lstatSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import createPreset from "conventional-changelog-conventionalcommits";
import { CommitParser } from "conventional-commits-parser";
import { Bumper } from "conventional-recommended-bump";
import semver from "semver";

const repositoryRoot = fileURLToPath(new URL("../../", import.meta.url));
const manifests = [
  "client/package.json",
  "client/packages/auth/package.json",
  "client/packages/config/package.json",
  "client/packages/foundation/package.json",
];
export const versionPaths = ["VERSION", "server/build.gradle.kts", ...manifests, "helm/taskmigo/Chart.yaml"];

function git(root, ...args) {
  return execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
}

function assertSha(sha) {
  if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error("Expected an immutable commit SHA");
}

function readBlob(root, sha, path, optional = false) {
  assertSha(sha);
  const entry = git(root, "ls-tree", sha, "--", path).trimEnd();
  if (optional && !entry) return null;
  if (!/^100644 blob [0-9a-f]{40}\t/.test(entry)) throw new Error("Expected a regular version file: " + path);
  return git(root, "show", sha + ":" + path);
}

export function parseVersion(value) {
  const version = value.trim();
  if (!semver.valid(version) || !/^\d+\.\d+\.\d+(-SNAPSHOT)?$/.test(version)) {
    throw new Error("Invalid application VERSION");
  }
  return version;
}

export function nextVersion(base, bump) {
  if (base === null) return "0.1.0-SNAPSHOT";
  const version = parseVersion(base);
  const numeric = semver.inc(version.replace(/-SNAPSHOT$/, ""), bump);
  if (!numeric) throw new Error("Invalid version increment");
  return numeric + (version.endsWith("-SNAPSHOT") ? "-SNAPSHOT" : "");
}

function replaceOne(content, pattern, version, path) {
  const matches = [...content.matchAll(pattern)];
  if (matches.length !== 1) throw new Error("Expected exactly one version declaration in " + path);
  parseVersion(matches[0][2]);
  return content.replace(pattern, (_, prefix, previous, suffix) => prefix + version + suffix);
}

export function synchronizeMirror(path, content, version) {
  parseVersion(version);
  if (path === "VERSION") return version + "\n";
  if (path === "server/build.gradle.kts") {
    return replaceOne(content, /^([ \t]*version = ")([^"]+)("[ \t]*)$/gm, version, path);
  }
  if (path === "helm/taskmigo/Chart.yaml") {
    return replaceOne(content, /^(appVersion: )([^\r\n]+)()$/gm, version, path);
  }
  if (manifests.includes(path)) {
    parseVersion(JSON.parse(content).version);
    return replaceOne(content, /^(  "version": ")([^"]+)(",?[ \t]*)$/gm, version, path);
  }
  throw new Error("Unexpected version mirror: " + path);
}

export async function recommendVersion(messages) {
  if (!messages.length) throw new Error("No commits in pull request");
  const preset = await createPreset();
  const parser = new CommitParser(preset.parser);
  const severity = { patch: 0, minor: 1, major: 2 };
  let bump = "patch";
  for (const message of messages) {
    if (!message.trim()) throw new Error("Commitlint rejected an empty pull request commit");
    const lint = spawnSync(
      process.execPath,
      [
        join(repositoryRoot, "node_modules", "@commitlint", "cli", "cli.js"),
        "--config",
        join(repositoryRoot, "commitlint.config.mjs"),
        "--strict",
      ],
      { cwd: repositoryRoot, input: message, encoding: "utf8" },
    );
    if (lint.error) throw lint.error;
    if (lint.status !== 0) throw new Error("Commitlint rejected a pull request commit");
    // Analyze separately to preserve the highest severity even if a change was subsequently reverted.
    const result = await new Bumper(repositoryRoot).commits([parser.parse(message)]).bump(preset.whatBump);
    const recommended = result.releaseType ?? "patch";
    if (severity[recommended] > severity[bump]) bump = recommended;
  }
  return bump;
}

export async function planVersion(root, base, head, baseRef) {
  if (!baseRef) throw new Error("Expected the actual PR base branch");
  assertSha(base);
  assertSha(head);
  try {
    git(root, "merge-base", "--is-ancestor", base, head);
  } catch {
    throw new Error("Base is not an ancestor of the PR head; update the PR");
  }
  const messages = git(root, "log", "--no-merges", "--format=%B", "-z", base + ".." + head).split("\0");
  if (messages.at(-1) === "") messages.pop();
  const recommended = await recommendVersion(messages);
  const baseVersion = readBlob(root, base, "VERSION", true);
  const bump = baseRef === "next" ? recommended : null;
  if (bump === null && baseVersion === null) {
    throw new Error("Stacked PR base has no VERSION; initialize versioning on next first");
  }
  const version = bump === null ? parseVersion(baseVersion) : nextVersion(baseVersion, bump);
  const changes = [];
  for (const path of versionPaths) {
    const original = readBlob(root, head, path, path === "VERSION");
    const content = synchronizeMirror(path, original ?? "", version);
    if (content !== original) changes.push({ path, content });
  }
  return { base, head, baseRef, version, bump, changes };
}

export function verifyMirrors(root, head) {
  const version = parseVersion(readBlob(root, head, "VERSION"));
  for (const path of versionPaths) {
    const content = readBlob(root, head, path);
    if (synchronizeMirror(path, content, version) !== content) {
      throw new Error("VERSION mirror differs: " + path);
    }
  }
  return version;
}

export function verifyPlan(plan) {
  if (plan.changes.length) {
    throw new Error(
      "Expected " + plan.version + "; synchronize: " + plan.changes.map((entry) => entry.path).join(", "),
    );
  }
}

function readWorkingMirror(root, path) {
  if (!versionPaths.includes(path)) throw new Error("Unexpected version mirror: " + path);
  const parts = path.split("/");
  let target = root;
  for (const part of parts.slice(0, -1)) {
    target = join(target, part);
    if (!lstatSync(target).isDirectory()) throw new Error("Expected a regular mirror directory: " + path);
  }
  target = join(target, parts.at(-1));
  try {
    if (!lstatSync(target).isFile()) throw new Error("Expected a regular working mirror: " + path);
    return readFileSync(target, "utf8");
  } catch (error) {
    if (error.code === "ENOENT" && path === "VERSION") return null;
    throw error;
  }
}

export function applyVersionPlan(root, plan) {
  if (git(root, "rev-parse", "HEAD").trim() !== plan.head) {
    throw new Error("Working checkout HEAD differs from the version plan head");
  }
  for (const { path } of plan.changes) {
    if (readWorkingMirror(root, path) !== readBlob(root, plan.head, path, path === "VERSION")) {
      throw new Error("Working tree differs from committed head: " + path);
    }
  }
  for (const { path, content } of plan.changes) writeFileSync(join(root, path), content);
}

export async function verifyMergedVersion(root, base, head, merged) {
  for (const sha of [base, head, merged]) assertSha(sha);
  if (git(root, "show", "-s", "--format=%P", merged).trim() !== base) {
    throw new Error("Expected the exact squash merge parent");
  }
  if (git(root, "rev-parse", head + "^{tree}") !== git(root, "rev-parse", merged + "^{tree}")) {
    throw new Error("Squash merge tree differs from the verified PR head");
  }
  const plan = await planVersion(root, base, head, "next");
  verifyPlan(plan);
  if (verifyMirrors(root, merged) !== plan.version) throw new Error("Merged version differs from expected version");
  return plan.version;
}
