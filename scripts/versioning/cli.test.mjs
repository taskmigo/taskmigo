import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { versionPaths } from "./version.mjs";

const cli = fileURLToPath(new URL("../cli.mjs", import.meta.url));
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });

test("repository CLI exposes help and rejects missing, unknown and invalid options", () => {
  const help = run("--help");
  assert.equal(help.status, 0, help.stderr);
  assert.match(help.stdout, /version/);
  assert.match(help.stdout, /changelog/);
  const planHelp = run("version", "plan", "--help");
  assert.equal(planHelp.status, 0, planHelp.stderr);
  assert.match(planHelp.stdout, /--base-ref/);
  for (const args of [
    [],
    ["unknown"],
    ["version", "plan"],
    ["version", "mirrors", "--head", "invalid"],
    ["changelog", "preview", "--unknown"],
  ]) {
    const result = run(...args);
    assert.notEqual(result.status, 0, args.join(" "));
    assert.ok(result.stderr.length > 0);
  }
});

test("CLI plan JSON, synchronization, verification and changelog preview use the same policy", () => {
  const root = mkdtempSync(join(tmpdir(), "taskmigo-cli-"));
  const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
  const write = (path, text) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  const commit = (message) => {
    git("add", ".");
    git("commit", "-q", "--allow-empty", "-m", message);
    return git("rev-parse", "HEAD");
  };
  try {
    git("init", "-q");
    git("config", "user.name", "Test");
    git("config", "user.email", "test@example.invalid");
    for (const path of versionPaths) {
      const content =
        path === "VERSION"
          ? "0.1.0-SNAPSHOT\n"
          : path.endsWith(".kts")
            ? '    version = "0.1.0-SNAPSHOT"\n'
            : path.endsWith(".yaml")
              ? "version: 0.8.0\nappVersion: 0.1.0-SNAPSHOT\n"
              : '{\n  "version": "0.1.0-SNAPSHOT"\n}\n';
      write(path, content);
    }
    const base = commit("chore: initialize fixture");
    write(
      ".changes/fragments/added-example.yaml",
      "kind: added\nbody: A useful new feature.\ntime: 2026-12-06T00:00:00Z\n",
    );
    const head = commit("feat: add capability");
    const options = ["--root", root, "--base", base, "--head", head, "--base-ref", "next"];
    const plan = run("version", "plan", ...options);
    assert.equal(plan.status, 0, plan.stderr);
    assert.equal(JSON.parse(plan.stdout).version, "0.1.0-SNAPSHOT");
    const planFile = join(root, "plan.json");
    const filePlan = run("version", "plan", ...options, "--output", planFile);
    assert.equal(filePlan.status, 0, filePlan.stderr);
    assert.equal(JSON.parse(readFileSync(planFile, "utf8")).version, "0.1.0-SNAPSHOT");
    rmSync(planFile);
    assert.equal(run("version", "verify", ...options, "--head-ref", "feature/example").status, 0);
    const sync = run("version", "sync", ...options);
    assert.equal(sync.status, 0, sync.stderr);
    const synced = commit("chore(version): synchronize application version");
    const verified = run(
      "version",
      "verify",
      "--root",
      root,
      "--base",
      base,
      "--head",
      synced,
      "--base-ref",
      "next",
      "--head-ref",
      "feature/example",
    );
    assert.equal(verified.status, 0, verified.stderr);
    const notes = run("changelog", "preview", "--root", root, "--base", base, "--head", synced);
    assert.equal(notes.status, 0, notes.stderr);
    assert.match(notes.stdout, /A useful new feature/);
    assert.match(notes.stdout, /v0\.1\.0-SNAPSHOT/);
    const prepared = run("version", "prepare", "--root", root, "--base", synced);
    assert.equal(prepared.status, 0, prepared.stderr);
    assert.equal(prepared.stdout.trim(), "0.2.0-SNAPSHOT");
    const release = commit("chore(release): prepare 0.2.0-SNAPSHOT");
    const releaseCheck = run(
      "version",
      "verify",
      "--root",
      root,
      "--base",
      synced,
      "--head",
      release,
      "--base-ref",
      "next",
      "--head-ref",
      "release/v0.2.0-SNAPSHOT",
    );
    assert.equal(releaseCheck.status, 0, releaseCheck.stderr);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
