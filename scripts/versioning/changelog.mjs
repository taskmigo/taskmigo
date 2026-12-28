import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseVersion } from "./version.mjs";

const fragmentDir = ".changes/fragments";
export const configPath = fileURLToPath(new URL("../../.changie.yaml", import.meta.url));

/** Authors a fragment with Changie, and adds the document start that Changie leaves out and yamllint requires. */
export function createFragment(root, options) {
  const directory = join(root, fragmentDir);
  const inherited = new Set(readdirSync(directory));
  execFileSync("changie", ["new", ...options], { cwd: root, stdio: "inherit" });
  for (const name of readdirSync(directory).filter((name) => name.endsWith(".yaml") && !inherited.has(name))) {
    const path = join(directory, name);
    const content = readFileSync(path, "utf8");
    if (!content.startsWith("---\n")) writeFileSync(path, "---\n" + content);
  }
}

export function renderChangelog(root, base, head, releaseVersion) {
  return renderRange(root, base, head, { releaseVersion });
}

export function renderPRChangelog(root, base, head) {
  return renderRange(root, base, head, { singlePR: true });
}

function renderRange(root, base, head, { releaseVersion, singlePR = false }) {
  for (const sha of [base, head]) {
    if (!/^[a-f0-9]{40}$/.test(sha)) throw new Error("Expected immutable base and head commit SHAs");
  }
  const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
  try {
    git("merge-base", "--is-ancestor", base, head);
  } catch {
    throw new Error("Changelog base is not an ancestor of head");
  }
  const version = parseVersion(releaseVersion ?? git("show", head + ":VERSION"));
  const fields = git("diff", "--name-status", "--no-renames", "-z", base, head, "--", fragmentDir).split("\0");
  if (fields.at(-1) === "") fields.pop();
  if (!fields.length) {
    if (singlePR) throw new Error("Ordinary PR must add exactly one changelog fragment; found 0");
    throw new Error("Add at least one changelog fragment using changie new");
  }
  if (fields.length % 2 !== 0) throw new Error("Invalid changelog fragment diff");

  const scratch = mkdtempSync(join(tmpdir(), "taskmigo-changie-"));
  try {
    copyFileSync(configPath, join(scratch, ".changie.yaml"));
    const target = join(scratch, fragmentDir);
    mkdirSync(target, { recursive: true });
    for (let i = 0; i < fields.length; i += 2) {
      const [status, path] = fields.slice(i, i + 2);
      if (status !== "A") throw new Error("Inherited changelog fragments are immutable: " + path);
      if (!/^\.changes\/fragments\/[a-zA-Z0-9._-]+\.yaml$/.test(path)) {
        throw new Error("Expected a flat Changie YAML fragment: " + path);
      }
      const entry = git("ls-tree", head, "--", path).trimEnd();
      if (!/^100644 blob [0-9a-f]{40}\t/.test(entry)) throw new Error("Expected a regular changelog fragment: " + path);
      writeFileSync(join(target, basename(path)), git("show", head + ":" + path));
    }

    if (singlePR && fields.length !== 2) {
      throw new Error("Ordinary PR must add exactly one changelog fragment; found " + fields.length / 2);
    }

    // Changie owns parsing, validation, sorting, and Markdown rendering.
    // Never batch the repository's historical fragments or execute its untrusted configuration in a write job.
    const notes = execFileSync("changie", ["batch", "v" + version, "--dry-run", "--allow-no-changes=false"], {
      cwd: scratch,
      encoding: "utf8",
      env: { ...process.env, CHANGIE_CONFIG_PATH: join(scratch, ".changie.yaml") },
      maxBuffer: 1024 * 1024,
    });
    return notes.trimEnd() + "\n";
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}
