import { execFileSync } from "node:child_process";
import { lstatSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";

const vendor = "client/packages/shadcn/";
const metadata = ["LICENSE", "README.md", "components.json", "package.json", "tsconfig.json", "upstream.json"];
const packageKeys = ["name", "version", "private", "type", "exports", "dependencies", "peerDependencies"];

function git(root, ...args) {
  return execFileSync("git", args, { cwd: root, maxBuffer: 16 * 1024 * 1024, encoding: "utf8" });
}

export function readGitInventory(root) {
  return git(root, "ls-tree", "-r", "-z", "HEAD", "--", vendor)
    .split("\0")
    .filter(Boolean)
    .map((line) => {
      const match = /^(\d{6}) (\w+) ([a-f0-9]{40})\tclient\/packages\/shadcn\/(.+)$/s.exec(line);
      if (!match || match[2] !== "blob") {
        throw new Error("Expected regular files in the Shadcn package: " + line);
      }
      return { path: match[4], mode: match[1], blob: match[3] };
    });
}

export function readWorkingInventory(root) {
  const paths = git(root, "ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", vendor)
    .split("\0")
    .filter(Boolean);
  return [...new Set(paths)].map((path) => {
    const stat = lstatSync(join(root, path));
    return {
      path: path.slice(vendor.length),
      mode: stat.isFile() && !(stat.mode & 0o111) ? "100644" : "invalid",
    };
  });
}

export function verifyPackageInventory(entries, manifest, pkg) {
  const components = Object.entries(manifest.files);
  const exports = Object.fromEntries(
    components.map(([path, entry]) => {
      if (
        typeof entry.item !== "string" ||
        !/^[a-z][a-z0-9-]*$/.test(entry.item) ||
        path !== "src/components/" + entry.item + ".tsx" ||
        !/^[a-f0-9]{40}$/.test(entry.blob)
      ) {
        throw new Error("Invalid generated component record: " + path);
      }
      return ["./" + entry.item, "./" + path];
    }),
  );
  const expected = [...metadata, ...components.map(([path]) => path)].sort();
  const actual = entries.map(({ path }) => path).sort();
  if (!isDeepStrictEqual(expected, actual)) {
    const extra = actual.filter((path) => !expected.includes(path));
    const missing = expected.filter((path) => !actual.includes(path));
    throw new Error("Invalid Shadcn package inventory: extra=" + extra.join(", ") + "; missing=" + missing.join(", "));
  }
  for (const { path, mode } of entries) {
    if (mode !== "100644") {
      throw new Error("Expected non-executable regular Shadcn file: " + path);
    }
  }
  if (
    !isDeepStrictEqual(Object.keys(pkg).sort(), [...packageKeys].sort()) ||
    pkg.name !== "@taskmigo/shadcn" ||
    pkg.private !== true ||
    pkg.type !== "module" ||
    !isDeepStrictEqual(pkg.exports, exports)
  ) {
    throw new Error(
      "Shadcn package metadata must expose only generated components without custom entrypoints or scripts",
    );
  }
  for (const name of [...Object.keys(pkg.dependencies), ...Object.keys(pkg.peerDependencies)]) {
    if (name.startsWith("@taskmigo/")) {
      throw new Error("Shadcn must not depend on Taskmigo packages: " + name);
    }
  }
  return Object.fromEntries(
    entries.filter(({ path }) => path.startsWith("src/components/")).map(({ path, blob }) => [path, blob]),
  );
}
