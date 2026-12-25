import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { activeRequirementIds, readRequirements, requirementIds } from "./requirement-identity.mjs";

export const layers = ["unit", "integration", "component", "feature", "visual", "e2e"];
export const risks = ["high", "medium", "low"];

const caseLine = /^- \[([ x])\] (.+) \(([^();]+); ([a-z0-9]+); ([a-z]+)\)$/;
const testLine = /^ {2}- `(.+)`$/;

/** The layer that owns a test, by where the test lives. Undefined for a file that is not a product test. */
export function layerOf(path) {
  if (/^e2e\/tests\/.+\.spec\.ts$/.test(path)) return "e2e";
  if (/^e2e\/visual\/.+\.spec\.ts$/.test(path)) return "visual";
  if (/\/src\/test\/java\/.+IntegrationTest\.java$/.test(path)) return "integration";
  if (/\/src\/test\/java\/.+Test\.java$/.test(path)) return "unit";
  if (!/^client\/.+\.test\.tsx?$/.test(path)) return undefined;
  // Tests against a real Redis server need more than Node, like the server's integration tests.
  if (/\.redis\.test\.ts$/.test(path)) return "integration";
  if (/\.browser\.test\.tsx$/.test(path)) return path.startsWith("client/packages/ui/") ? "component" : "feature";
  return "unit";
}

/** Reads the cases of one file. A case is checked exactly when it names the tests that prove it. */
export function parseCases(path, text) {
  const cases = [];
  const errors = [];
  let feature = "";
  let current;

  for (const [index, line] of text.split("\n").entries()) {
    const location = path + ":" + (index + 1);
    if (line.startsWith("## ")) feature = line.slice(3);

    const test = testLine.exec(line);
    if (test && current) {
      current.tests.push(test[1]);
      continue;
    }

    if (!line.startsWith("- [")) {
      if (line.trim()) current = undefined;
      continue;
    }

    const match = caseLine.exec(line);
    if (!match) {
      errors.push("Expected `- [ ] Text. (REQUIREMENT, ...; layer; risk)` at " + location);
      current = undefined;
      continue;
    }

    const [, mark, title, requirements, layer, risk] = match;
    current = {
      checked: mark === "x",
      feature,
      layer,
      location,
      requirements: requirements === "none" ? [] : requirements.split(", "),
      risk,
      tests: [],
      title,
    };
    if (!layers.includes(layer)) errors.push("Unknown layer " + layer + " at " + location);
    if (!risks.includes(risk)) errors.push("Unknown risk " + risk + " at " + location);
    cases.push(current);
  }

  for (const item of cases) {
    if (item.checked !== item.tests.length > 0) {
      errors.push("Check a case exactly when it names a test, at " + item.location);
    }
  }

  return { cases, errors };
}

/** Finds the files that hold a named test: `ClassTest.method` for JUnit, `file.test.ts › title` otherwise. */
export function findTest(name, sources) {
  const [file, title] = name.split(" › ");
  if (title !== undefined) {
    return (sources.get(file) ?? []).filter(({ text }) => text.includes(title)).map(({ path }) => path);
  }
  const java = /^(\w+)\.(\w+)$/.exec(name);
  if (!java) return [];

  return (sources.get(java[1] + ".java") ?? [])
    .filter(({ text }) => text.includes("void " + java[2] + "("))
    .map(({ path }) => path);
}

export function validateCases(cases, requirements, sources) {
  const errors = [];
  for (const item of cases) {
    for (const id of item.requirements) {
      if (!requirements.has(id)) errors.push("Not an active requirement: " + id + " at " + item.location);
    }

    const found = item.tests.map((name) => ({ name, paths: findTest(name, sources) }));
    for (const { name, paths } of found) {
      if (paths.length === 0) errors.push("Test not found: " + name + " at " + item.location);
    }
    const actual = found.flatMap(({ paths }) => paths.map((path) => layerOf(path)));
    if (actual.length > 0 && !actual.includes(item.layer)) {
      errors.push("No test at the " + item.layer + " layer, only " + [...new Set(actual)] + ", at " + item.location);
    }
  }

  return errors;
}

/**
 * Requirements that share a section or a paragraph are one unit, because the specification gives them one text.
 * "Verify" lists are left out: they repeat requirements that are stated elsewhere.
 */
export function requirementsWithoutCase(documents, cases) {
  const cited = new Set(cases.flatMap((item) => item.requirements));
  const missing = [];

  for (const text of Object.values(documents)) {
    const units = new Map();
    const seen = new Set();
    let section;
    for (const [index, line] of text.split("\n").entries()) {
      const heading = /^#{1,6}\s+(?:(\S+) — )?/.exec(line);
      if (heading) section = heading[1] && requirementIds(heading[1]).size > 0 ? index : undefined;
      const group = heading?.[1] ?? /^(?:- )?\*\*(?:Business rules \()?([^*]+?)\)?:\*\*/.exec(line)?.[1];
      for (const id of requirementIds(group ?? "")) {
        if (seen.has(id)) continue;
        seen.add(id);
        const unit = section ?? index;
        units.set(unit, [...(units.get(unit) ?? []), id]);
      }
    }
    missing.push(...[...units.values()].filter((ids) => !ids.some((id) => cited.has(id))));
  }

  return missing.map(([first]) => first);
}

export function summary(files) {
  const rows = files.map(({ name, cases }) => {
    const missing = cases.filter((item) => !item.checked);

    return [
      name,
      cases.length,
      cases.length - missing.length,
      ...risks.map((risk) => missing.filter((item) => item.risk === risk).length),
    ];
  });
  const total = rows.reduce((sum, row) => sum.map((value, index) => value + (row[index + 1] ?? 0)), [0, 0, 0, 0, 0]);
  const table = [
    ["Capability", "Cases", "Covered", "Missing: high", "Missing: medium", "Missing: low"],
    ["---", "---:", "---:", "---:", "---:", "---:"],
    ...rows,
    ["**Total**", ...total],
  ];

  return table.map((row) => "| " + row.join(" | ") + " |").join("\n");
}

export function gaps(files) {
  return risks
    .flatMap((risk) =>
      files.flatMap(({ name, cases }) =>
        cases
          .filter((item) => !item.checked && item.risk === risk)
          .map((item) => `- ${risk}, ${item.layer}: ${name}, ${item.feature}: ${item.title}`),
      ),
    )
    .join("\n");
}

/** Reads every case and every test of the repository. */
export function readCatalogue(root) {
  const tracked = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  }).split("\0");
  const read = (path) => readFileSync(join(root, path), "utf8");
  const sources = Map.groupBy(
    tracked.filter((path) => layerOf(path)).map((path) => ({ path, text: read(path) })),
    ({ path }) => basename(path),
  );
  const files = tracked
    .filter((path) => dirname(path) === "testing/cases" && path.endsWith(".md") && basename(path) !== "README.md")
    .sort()
    .map((path) => ({ name: basename(path, ".md"), ...parseCases(path, read(path)) }));
  const product = join(root, "docs/product");

  return {
    active: activeRequirementIds(product),
    documents: readRequirements(product),
    files,
    sources,
  };
}

function main() {
  const { active, documents, files, sources } = readCatalogue(fileURLToPath(new URL("../../", import.meta.url)));
  const cases = files.flatMap((file) => file.cases);
  const errors = [...files.flatMap((file) => file.errors), ...validateCases(cases, active, sources)];
  const uncited = requirementsWithoutCase(documents, cases);

  if (errors.length > 0) {
    process.stderr.write(errors.join("\n") + "\n");
    process.exitCode = 1;
  }
  process.stdout.write("## Test cases\n\n" + summary(files) + "\n");
  if (uncited.length > 0) process.stdout.write("\nRequirements without a case: " + uncited.join(", ") + "\n");
  if (process.argv.includes("--gaps")) process.stdout.write("\n### Missing\n\n" + gaps(files) + "\n");
}

if (import.meta.main ?? process.argv[1] === fileURLToPath(import.meta.url)) main();
