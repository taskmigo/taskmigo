import { execFileSync } from "node:child_process";
import { lstatSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import lint from "@commitlint/lint";
import load from "@commitlint/load";
import createPreset from "conventional-changelog-conventionalcommits";
import { CommitParser } from "conventional-commits-parser";
import { Bumper } from "conventional-recommended-bump";
import semver from "semver";

const repositoryRoot = fileURLToPath(new URL("../../", import.meta.url));
const manifests = [
  "client/package.json",
  "client/hosts/web/package.json",
  "client/hosts/authorization/package.json",
  "client/packages/auth/package.json",
  "client/packages/config/package.json",
  "client/packages/foundation/package.json",
  "client/packages/shadcn/package.json",
  "client/packages/ui/package.json",
];
export const versionPaths = ["VERSION", "server/build.gradle.kts", ...manifests, "helm/taskmigo/Chart.yaml"];

export function git(root, ...args) {
  return execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
}

export function assertSha(sha) {
  if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error("Expected an immutable commit SHA");
}

export function readBlobs(root, sha, paths, optionalPaths = []) {
  assertSha(sha);
  if (!paths.length) return new Map();

  const entries = new Map(
    git(root, "--literal-pathspecs", "ls-tree", "-r", "-t", "-z", sha, "--", ...paths)
      .split("\0")
      .filter(Boolean)
      .map((entry) => {
        const separator = entry.indexOf("\t");
        return [entry.slice(separator + 1), entry.slice(0, separator)];
      }),
  );
  const contents = new Map();
  const objects = new Map();
  for (const path of paths) {
    const entry = entries.get(path);
    if (entry === undefined && optionalPaths.includes(path)) {
      contents.set(path, null);
      continue;
    }
    const match = /^100644 blob ([0-9a-f]{40})$/.exec(entry ?? "");
    if (!match) throw new Error("Expected a regular version file: " + path);
    objects.set(path, match[1]);
  }
  if (!objects.size) return contents;

  // Git frames each blob with its byte length, so embedded newlines and multibyte text are safe.
  const output = execFileSync("git", ["cat-file", "--batch"], {
    cwd: root,
    input: [...objects.values()].join("\n") + "\n",
    maxBuffer: 16 * 1024 * 1024,
  });
  let offset = 0;
  for (const [path, oid] of objects) {
    const newline = output.indexOf(10, offset);
    if (newline < 0) throw new Error("Invalid Git blob response: " + path);
    const header = /^([0-9a-f]{40}) blob (\d+)$/.exec(output.toString("ascii", offset, newline));
    if (!header || header[1] !== oid) throw new Error("Invalid Git blob response: " + path);
    const start = newline + 1;
    const size = Number(header[2]);
    const end = start + size;
    if (!Number.isSafeInteger(size) || end >= output.length || output[end] !== 10) {
      throw new Error("Invalid Git blob response: " + path);
    }
    contents.set(path, output.toString("utf8", start, end));
    offset = end + 1;
  }
  if (offset !== output.length) throw new Error("Unexpected trailing Git blob response");
  return contents;
}

export function readBlob(root, sha, path, optional = false) {
  return readBlobs(root, sha, [path], optional ? [path] : []).get(path);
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

let lintConfiguration;

async function lintMessage(message) {
  if (!message.trim()) throw new Error("Commitlint rejected an empty pull request commit");
  lintConfiguration ??= load({}, { cwd: repositoryRoot, file: join(repositoryRoot, "commitlint.config.mjs") });
  const config = await lintConfiguration;
  if (!Object.keys(config.rules).length) throw new Error("Commitlint configuration contains no rules");
  const result = await lint(message, config.rules, {
    parserOpts: config.parserPreset?.parserOpts,
    plugins: config.plugins,
    ignores: config.ignores,
    defaultIgnores: config.defaultIgnores,
  });
  // Match the CLI's strict mode: warnings are failures even when the report is valid.
  if (!result.valid || result.warnings.length) {
    const problems = [...result.errors, ...result.warnings].map(({ name, message }) => name + ": " + message);
    throw new Error("Commitlint rejected a pull request commit:\n" + problems.join("\n"));
  }
}

export async function lintedCommitMessages(root, base, head) {
  assertSha(base);
  assertSha(head);
  try {
    git(root, "merge-base", "--is-ancestor", base, head);
  } catch {
    throw new Error("Base is not an ancestor of the PR head; update the PR");
  }
  const commits = git(root, "log", "--no-merges", "--format=%H%x00%B", "-z", base + ".." + head).split("\0");
  if (commits.at(-1) === "") commits.pop();
  if (commits.length % 2 !== 0) throw new Error("Invalid commit range output");
  const messages = [];
  for (let index = 0; index < commits.length; index += 2) {
    try {
      const message = commits[index + 1];
      await lintMessage(message);
      messages.push(message);
    } catch (error) {
      throw new Error("Commit " + commits[index] + ": " + error.message, { cause: error });
    }
  }
  return messages;
}

export async function lintCommitRange(root, base, head) {
  return (await lintedCommitMessages(root, base, head)).length;
}

export async function recommendVersion(messages) {
  if (!messages.length) throw new Error("No non-merge commits in release range");
  const preset = await createPreset();
  const parser = new CommitParser(preset.parser);
  const severity = { patch: 0, minor: 1, major: 2 };
  let bump = "patch";
  for (const message of messages) {
    // Analyze separately to preserve the highest severity even if a change was subsequently reverted.
    const result = await new Bumper(repositoryRoot).commits([parser.parse(message)]).bump(preset.whatBump);
    const recommended = result.releaseType ?? "patch";
    if (severity[recommended] > severity[bump]) bump = recommended;
  }
  return bump;
}

export async function planVersion(root, base, head, baseRef) {
  if (!baseRef) throw new Error("Expected the actual PR base branch");
  const commitCount = await lintCommitRange(root, base, head);
  if (git(root, "rev-list", "--merges", base + ".." + head).trim()) {
    throw new Error("PR history must be linear; rebase the source branch before integration");
  }
  if (commitCount === 0) throw new Error("Expected a nonempty commit range");
  const baseVersion = readBlob(root, base, "VERSION", true);
  if (baseVersion === null && baseRef !== "next") {
    throw new Error("Stacked PR base has no VERSION; initialize versioning on next first");
  }
  if (git(root, "diff", "--name-only", base, head, "--", ".changes/releases").trim()) {
    throw new Error("Only a dedicated Release PR can change release notes");
  }
  const version = baseVersion === null ? nextVersion(null, "patch") : parseVersion(baseVersion);
  const bump = null;
  const changes = [];
  const originals = readBlobs(root, head, versionPaths, ["VERSION"]);
  for (const path of versionPaths) {
    const original = originals.get(path);
    const content = synchronizeMirror(path, original ?? "", version);
    if (content !== original) changes.push({ path, content });
  }
  return { base, head, baseRef, version, bump, changes };
}

export function verifyMirrors(root, head) {
  const contents = readBlobs(root, head, versionPaths);
  const version = parseVersion(contents.get("VERSION"));
  for (const path of versionPaths) {
    const content = contents.get(path);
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
  const originals = readBlobs(
    root,
    plan.head,
    plan.changes.map(({ path }) => path),
    ["VERSION"],
  );
  for (const { path } of plan.changes) {
    if (readWorkingMirror(root, path) !== originals.get(path)) {
      throw new Error("Working tree differs from committed head: " + path);
    }
  }
  for (const { path, content } of plan.changes) writeFileSync(join(root, path), content);
}
