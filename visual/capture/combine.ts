import { spawnSync } from "node:child_process";
import { constants, copyFileSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

interface Captures {
  captures: string;
  results: string;
  mergeReports: (blobs: string, output: string) => void;
}

/**
 * Puts the screenshots and reports that the capture shards uploaded where a capture in one run leaves them.
 * It judges nothing: the comparison reports a screenshot that no shard captured.
 */
export function combineCaptures({ captures, results, mergeReports }: Captures) {
  const shards = existsSync(captures) ? readdirSync(captures).sort() : [];
  const blobs = join(captures, "blobs");
  for (const shard of shards) {
    const evidence = join(captures, shard, "results");
    copyFiles(join(evidence, "candidates"), join(results, "candidates"));
    copyFiles(join(captures, shard, "blob-report"), blobs);
    rmSync(join(evidence, "candidates"), { recursive: true, force: true });
    copyFiles(evidence, join(results, "capture-shards", shard));
  }
  if (existsSync(blobs)) mergeReports(blobs, join(results, "capture-report.json"));
  return shards;
}

// Two shards never own the same screenshot or report, so an overwrite would hide a mistake.
function copyFiles(from: string, to: string) {
  if (!existsSync(from)) return;
  for (const entry of readdirSync(from, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const source = join(entry.parentPath, entry.name);
    const target = join(to, relative(from, source));
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(source, target, constants.COPYFILE_EXCL);
  }
}

function mergeReports(blobs: string, output: string) {
  const { status } = spawnSync("pnpm", ["exec", "playwright", "merge-reports", "--reporter=json", blobs], {
    cwd: fileURLToPath(new URL("../", import.meta.url)),
    env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_FILE: output },
    stdio: "inherit",
  });
  if (status !== 0) throw new Error("Cannot merge the reports of the capture shards");
}

if (import.meta.main) {
  const results = fileURLToPath(new URL("../results/", import.meta.url));
  const captures = fileURLToPath(new URL("../captures/", import.meta.url));
  rmSync(results, { recursive: true, force: true });
  mkdirSync(results, { recursive: true });
  console.log("Combined captures: " + (combineCaptures({ captures, results, mergeReports }).join(", ") || "none"));
}
