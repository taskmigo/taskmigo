import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { readWorkingInventory, verifyPackageInventory } from "../../.github/ci/shadcn-inventory.mjs";

const root = new URL("../packages/shadcn/", import.meta.url);
const manifest = JSON.parse(await readFile(new URL("upstream.json", root), "utf8"));
const config = JSON.parse(await readFile(new URL("components.json", root), "utf8"));
if (manifest.registry !== "base-vega" || config.style !== manifest.registry || !config.rsc) {
  throw new Error("Shadcn must use the Base UI Vega registry with RSC enabled.");
}
if (manifest.cliVersion !== "4.24.1" || !manifest.generation?.runId || !manifest.generation?.sourceSha) {
  throw new Error("Missing fresh-install provenance.");
}
const files = Object.keys(manifest.files).toSorted();
const shadcn = JSON.parse(await readFile(new URL("package.json", root), "utf8"));
verifyPackageInventory(readWorkingInventory(fileURLToPath(new URL("../../", import.meta.url))), manifest, shadcn);

for (const path of files) {
  const bytes = await readFile(new URL(path, root));
  if (/["'](?:radix-ui|@radix-ui\/[^"']+)["']|\basChild\b/.test(bytes.toString("utf8"))) {
    throw new Error(`Radix source is not allowed: ${path}`);
  }
  const blob = createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");
  if (blob !== manifest.files[path].blob) {
    throw new Error(`Vendored component differs from upstream: ${path}`);
  }
}

const ui = JSON.parse(await readFile(new URL("../packages/ui/package.json", import.meta.url), "utf8"));
const lockfile = await readFile(new URL("../pnpm-lock.yaml", import.meta.url), "utf8");
if (!shadcn.dependencies["@base-ui/react"] || /(?:^|[\s'"/])(?:radix-ui@|@radix-ui\/)/m.test(lockfile)) {
  throw new Error("Base UI is required; Radix dependencies are prohibited.");
}
const applications = await readdir(new URL("../hosts/", import.meta.url));

const manifests = await Promise.all(
  applications.map(async (name) =>
    JSON.parse(await readFile(new URL(`../hosts/${name}/package.json`, import.meta.url), "utf8")),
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

console.log(
  `Verified ${files.length} unmodified ${manifest.registry} components from run ${manifest.generation.runId}.`,
);
