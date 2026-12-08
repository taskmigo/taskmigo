import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";

const root = new URL("../packages/shadcn/", import.meta.url);
const manifest = JSON.parse(await readFile(new URL("upstream.json", root), "utf8"));
const files = Object.keys(manifest.files).toSorted();
const entries = await readdir(new URL("src/components/", root));
const actual = entries.map((name) => `src/components/${name}`).toSorted();

if (JSON.stringify(actual) !== JSON.stringify(files)) {
  throw new Error("Upstream component inventory differs from pinned provenance.");
}

for (const path of files) {
  const bytes = await readFile(new URL(path, root));
  const blob = createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");
  if (blob !== manifest.files[path].blob) {
    throw new Error(`Vendored component differs from upstream: ${path}`);
  }
}

const shadcn = JSON.parse(await readFile(new URL("package.json", root), "utf8"));
const ui = JSON.parse(await readFile(new URL("../packages/ui/package.json", import.meta.url), "utf8"));
const applications = await readdir(new URL("../apps/", import.meta.url));
const manifests = await Promise.all(
  applications.map(async (name) =>
    JSON.parse(await readFile(new URL(`../apps/${name}/package.json`, import.meta.url), "utf8")),
  ),
);
if (
  shadcn.dependencies["@taskmigo/ui"] ||
  ui.dependencies["@taskmigo/shadcn"] !== "workspace:*" ||
  manifests.some(
    (manifest) => manifest.dependencies["@taskmigo/shadcn"] || manifest.dependencies["@taskmigo/ui"] !== "workspace:*",
  )
) {
  throw new Error("Expected application → @taskmigo/ui → @taskmigo/shadcn dependency direction.");
}

console.log(`Verified ${files.length} unmodified upstream components at ${manifest.revision}.`);
