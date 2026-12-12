import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { readGitInventory, readWorkingInventory, verifyPackageInventory } from "./shadcn-inventory.mjs";

const repository = fileURLToPath(new URL("../../", import.meta.url));
const vendor = "client/packages/shadcn";
const root = join(repository, vendor);
const manifest = JSON.parse(readFileSync(join(root, "upstream.json"), "utf8"));
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const entries = readGitInventory(repository);

test("the current tracked Shadcn package contains only approved metadata and generated components", () => {
  const hashes = verifyPackageInventory(entries, manifest, pkg);
  assert.deepEqual(
    hashes,
    Object.fromEntries(Object.entries(manifest.files).map(([path, entry]) => [path, entry.blob])),
  );
});

test("reject extra files anywhere in the package and missing metadata", () => {
  for (const path of [
    "src/hooks/custom.ts",
    "src/utils/custom.ts",
    "custom.css",
    "index.ts",
    ".npmrc",
    "src/components/custom.tsx",
  ]) {
    assert.throws(
      () => verifyPackageInventory([...entries, { path, mode: "100644" }], manifest, pkg),
      /Invalid Shadcn package inventory/,
    );
  }
  assert.throws(
    () =>
      verifyPackageInventory(
        entries.filter(({ path }) => path !== "LICENSE"),
        manifest,
        pkg,
      ),
    /Invalid Shadcn package inventory/,
  );
});

test("reject custom package entrypoints, scripts, exports and internal dependencies", () => {
  for (const patch of [
    { scripts: { postinstall: "node custom.js" } },
    { main: "./src/components/button.tsx" },
    { imports: { "#custom": "./custom.js" } },
    { exports: { ...pkg.exports, "./custom": "./src/components/button.tsx" } },
    { exports: { ...pkg.exports, "./button": "./src/components/select.tsx" } },
  ]) {
    assert.throws(
      () => verifyPackageInventory(entries, manifest, { ...pkg, ...patch }),
      /custom entrypoints or scripts/,
    );
  }
  assert.throws(
    () =>
      verifyPackageInventory(entries, manifest, {
        ...pkg,
        dependencies: { ...pkg.dependencies, "@taskmigo/ui": "workspace:*" },
      }),
    /must not depend on Taskmigo packages/,
  );
});

test("allow a new generated component with the corresponding manifest and export", () => {
  const path = "src/components/calendar.tsx";
  const blob = "a".repeat(40);
  const next = { ...manifest, files: { ...manifest.files, [path]: { item: "calendar", blob } } };
  const nextPkg = { ...pkg, exports: { ...pkg.exports, "./calendar": "./" + path } };
  assert.equal(verifyPackageInventory([...entries, { path, mode: "100644", blob }], next, nextPkg)[path], blob);
});

test("real Git and worktree inventory reject symlinks, executable files and untracked source", () => {
  const scratch = mkdtempSync(join(tmpdir(), "shadcn-inventory-test-"));
  const git = (...args) => execFileSync("git", args, { cwd: scratch, stdio: "pipe" });
  try {
    git("init", "-q");
    for (const { path } of entries) {
      const destination = join(scratch, vendor, path);
      mkdirSync(dirname(destination), { recursive: true });
      writeFileSync(destination, "fixture\n");
    }
    git("add", ".");
    git("-c", "user.name=Test", "-c", "user.email=test@example.com", "commit", "-qm", "fixture");
    verifyPackageInventory(readGitInventory(scratch), manifest, pkg);
    const extra = join(scratch, vendor, "src/custom.ts");
    writeFileSync(extra, "export {};\n");
    assert.throws(
      () => verifyPackageInventory(readWorkingInventory(scratch), manifest, pkg),
      /Invalid Shadcn package inventory/,
    );
    rmSync(extra);
    const component = join(scratch, vendor, "src/components/button.tsx");
    rmSync(component);
    symlinkSync("../custom.ts", component);
    git("add", ".");
    git("-c", "user.name=Test", "-c", "user.email=test@example.com", "commit", "-qm", "symlink");
    assert.throws(() => verifyPackageInventory(readGitInventory(scratch), manifest, pkg), /non-executable regular/);
    rmSync(component);
    writeFileSync(component, "fixture\n", { mode: 0o755 });
    git("add", ".");
    git("update-index", "--chmod=+x", vendor + "/src/components/button.tsx");
    git("-c", "user.name=Test", "-c", "user.email=test@example.com", "commit", "-qm", "executable");
    assert.throws(() => verifyPackageInventory(readGitInventory(scratch), manifest, pkg), /non-executable regular/);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});
