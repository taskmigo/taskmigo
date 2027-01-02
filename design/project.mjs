// What exists in the source tree, for the ownership rules.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, posix } from "node:path";
import { fileURLToPath } from "node:url";

export const root = fileURLToPath(new URL("../", import.meta.url));
export const documentPath = "design/taskmigo.fig";

export const readText = (path) => readFileSync(join(root, path), "utf8");
export const readJson = (path) => JSON.parse(readText(path));

export function project() {
  const packageRoots = {};
  for (const group of ["client/packages", "client/hosts"]) {
    for (const name of readdirSync(join(root, group))) {
      const manifest = join(group, name, "package.json");
      if (existsSync(join(root, manifest))) packageRoots[readJson(manifest).name] = `${group}/${name}`;
    }
  }
  const uiRoot = packageRoots["@taskmigo/ui"];
  const uiExports = Object.fromEntries(
    Object.entries(readJson(uiRoot + "/package.json").exports).map(([name, target]) => [
      name,
      posix.join(uiRoot, target),
    ]),
  );
  return { exists: (path) => existsSync(join(root, path)), packageRoots, uiExports };
}
