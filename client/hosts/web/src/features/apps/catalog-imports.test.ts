import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";

const root = new URL("./", import.meta.url);

const sources = readdirSync(root, { recursive: true, encoding: "utf8" }).filter(
  (path) => /\.tsx?$/.test(path) && !path.includes(".test."),
);

/** Code of the host that knows nothing about one business. */
const common = /^#\/(?:features\/shared|internal)\//;

// Apps combine common components. Code for one business belongs in the page files of its app.
it.each(sources)("%s only imports common code", (path) => {
  const imports = [...readFileSync(new URL(path, root), "utf8").matchAll(/(?:from|import\()\s*"(#[^"]+)"/g)];

  expect(imports.map(([, module = ""]) => module).filter((module) => !common.test(module))).toEqual([]);
});
