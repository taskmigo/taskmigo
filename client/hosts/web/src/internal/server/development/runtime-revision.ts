import "server-only";

import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";

const runtimeDirectories = [
  "src/internal/runtime/connection",
  "../../packages/kernel/src",
  "../../packages/protocol/src",
  "../../packages/sdk/src",
  "../../packages/sdk-react/src",
  "../../packages/foundation/src",
];

export async function readRuntimeRevision(): Promise<string> {
  const directories = await Promise.all(
    runtimeDirectories.map(async (directory) => {
      const absolute = resolve(process.cwd(), directory);

      const entries = await readdir(absolute, { recursive: true, withFileTypes: true });

      return entries
        .filter((entry) => entry.isFile() && /\.(ts|tsx)$/.test(entry.name) && !/\.test\./.test(entry.name))
        .map((entry) => resolve(entry.parentPath, entry.name));
    }),
  );

  const paths = directories.flat().toSorted();
  const contents = await Promise.all(paths.map((path) => readFile(path)));
  const hash = createHash("sha256");

  for (const [index, path] of paths.entries()) {
    const content = contents[index];
    if (content) {
      hash.update(path);
      hash.update("\0");
      hash.update(content);
      hash.update("\0");
    }
  }

  return hash.digest("hex");
}
