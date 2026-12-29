/**
 * Asks each runner which Test Case references its tests declare, through the runner's own discovery. No test runs, so
 * test results cannot change the answer. Nothing is kept between runs: a source is complete exactly when its discovery
 * succeeded now, on the checked-out revision.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";

import { isAlias, isBareReference, layerOf } from "./test-case-traceability.mjs";

export const fixtureModule = join("testing", "traceability-fixture");

function execute(command, args, options) {
  // Build output goes to stderr, so that stdout holds only the result, which --mode=agent prints as JSON.
  const result = spawnSync(command, args, { stdio: ["ignore", 2, 2], ...options });
  if (result.error) return result.error.message;
  return result.status === 0 ? undefined : `${command} exited with ${result.status ?? result.signal}`;
}

function withTemporaryFile(read) {
  const directory = mkdtempSync(join(tmpdir(), "test-case-discovery-"));
  try {
    return read(join(directory, "discovery.json"));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

const evidence = (source, problem, tests) => ({ source, complete: !problem, ...(problem ? { problem } : {}), tests });

/** An unreadable or cut off runner output is missing evidence, never an empty list of tests. */
function readOutput(source, failed, read) {
  try {
    const { problem, tests } = read();
    return evidence(source, problem ?? failed, tests);
  } catch (error) {
    return evidence(source, failed ?? `unreadable discovery output: ${error.message}`, []);
  }
}

export function discoverVitest(root, run = execute) {
  return withTemporaryFile((output) => {
    const failed = run("node", ["test/discover-test-cases.mjs", output], { cwd: join(root, "client") });
    return readOutput("vitest", failed, () => {
      const listing = JSON.parse(readFileSync(output, "utf8"));
      if (!Array.isArray(listing?.problems) || !Array.isArray(listing.tests)) throw new Error("not a Vitest listing");
      const { problems, tests } = listing;
      return {
        problem: problems.slice(0, 5).join("; ") || undefined,
        tests: tests.map((test) => ({ ...test, layer: layerOf(test.file) })),
      };
    });
  });
}

/** Reads Playwright's JSON reporter output of `--list`. */
export function playwrightTests(report, root) {
  const tests = [];
  const walk = (suite, titles) => {
    const path = suite.title && suite.title !== suite.file ? [...titles, suite.title] : titles;
    for (const spec of suite.specs ?? []) {
      const file = relative(root, join(report.config.rootDir, spec.file)).split(sep).join("/");
      for (const test of spec.tests) {
        const annotations = test.annotations.filter(({ type }) => type === "testcase");
        // A tag is not the declaration syntax, so a reference written as one is reported instead of being lost.
        const tags = (spec.tags ?? []).filter((tag) => {
          const value = tag.replace(/^@/, "");
          const [prefix, ...rest] = value.split(":");
          return isBareReference(value) || (rest.length && (prefix === "testcase" || isAlias(prefix)));
        });
        const aliases = [...test.annotations.map(({ type }) => type).filter(isAlias), ...tags.map((tag) => `@${tag}`)];
        if (!annotations.length && !aliases.length) continue;
        tests.push({
          name: `${file} › ${[...path, spec.title].join(" › ")}`,
          file,
          line: spec.line,
          layer: layerOf(file),
          references: annotations.map(({ description }) => description ?? ""),
          ...(aliases.length ? { aliases } : {}),
        });
      }
    }
    for (const child of suite.suites ?? []) walk(child, path);
  };
  for (const suite of report.suites) walk(suite, []);
  // Each project lists the same declaration again.
  return [...new Map(tests.map((test) => [JSON.stringify(test), test])).values()];
}

/** `directory` is the package that owns Playwright and `config`, relative to it, its configuration. */
export function discoverPlaywright(root, source, directory, { config = "playwright.config.ts", run = execute } = {}) {
  return withTemporaryFile((output) => {
    const failed = run("pnpm", ["exec", "playwright", "test", "--list", "--reporter=json", `--config=${config}`], {
      cwd: join(root, directory),
      env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_FILE: output },
    });
    return readOutput(source, failed, () => {
      const report = JSON.parse(readFileSync(output, "utf8"));
      const empty = report.suites.length ? undefined : "no tests listed";
      return { problem: report.errors?.[0]?.message ?? empty, tests: playwrightTests(report, root) };
    });
  });
}

const entities = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decode = (text) =>
  text
    .replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, "$1")
    .replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (_, name) =>
      name.startsWith("#") ? String.fromCodePoint(Number(name.slice(1).replace("x", "0x"))) : entities[name],
    );
const attribute = (element, name) => {
  const found = new RegExp(`\\s${name}="([^"]*)"`).exec(element);
  return found ? decode(found[1]) : undefined;
};

/** Reads the test identifiers, tags and method sources of a JUnit Platform Open Test Reporting events file. */
export function junitTests(xml) {
  if (!/<\/(?:[\w-]+:)?events>\s*$/.test(xml)) throw new Error("the JUnit events file is cut off");
  const tests = [];
  for (const [, body] of xml.matchAll(/<(?:[\w-]+:)?started\b([\s\S]*?)<\/(?:[\w-]+:)?started>/g)) {
    const method = /<(?:[\w-]+:)?methodSource\b[^>]*>/.exec(body)?.[0];
    if (!method) continue;
    const tags = [...body.matchAll(/<(?:[\w-]+:)?tag>([\s\S]*?)<\/(?:[\w-]+:)?tag>/g)].map((tag) => decode(tag[1]));
    const references = tags.filter((tag) => tag.startsWith("testcase:")).map((tag) => tag.slice("testcase:".length));
    const prefixes = tags.filter((tag) => tag.includes(":")).map((tag) => tag.split(":")[0]);
    const aliases = [...new Set(prefixes.filter(isAlias)), ...tags.filter(isBareReference)];
    if (tags.includes("testcase")) references.push("");
    if (!references.length && !aliases.length) continue;
    const className = attribute(method, "className");
    const topLevel = className.split("$")[0];
    tests.push({
      name: `${className}#${attribute(method, "methodName")}`,
      layer: topLevel.endsWith("IntegrationTest") ? "integration" : "unit",
      references,
      ...(aliases.length ? { aliases } : {}),
    });
  }
  // Every invocation of a template or factory repeats the declaration of its method.
  return [...new Map(tests.map((test) => [JSON.stringify(test), test])).values()];
}

export function reportDirectories(directory) {
  return readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !["src", "node_modules", ".gradle"].includes(entry.name))
    .flatMap((entry) => {
      const path = join(directory, entry.name);
      return entry.name === "test-case-discovery" ? [path] : reportDirectories(path);
    });
}

export function reportFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return reportFiles(path);
    return entry.name.endsWith(".xml") ? [path] : [];
  });
}

/** JUnit reports the class and not its file, so the file is named when the class is where Gradle expects it. */
function located(root, module, test) {
  const topLevel = test.name.split(/[#$]/)[0];
  const file = join(module, "src", "test", "java", ...topLevel.split(".")) + ".java";
  return existsSync(file) ? { ...test, file: relative(root, file).split(sep).join("/") } : test;
}

export function discoverJunit(root, run = execute) {
  const server = join(root, "server");
  // A report of an earlier run describes another revision, so none may survive into this one.
  for (const directory of reportDirectories(server)) rmSync(directory, { recursive: true, force: true });
  const failed = run("./gradlew", ["--console=plain", "--continue", "testCaseDiscovery"], { cwd: server });
  return readOutput("junit", failed, () => {
    // The fixture module's references are for the discovery check, not for catalogue cases.
    const fixture = join(server, fixtureModule);
    const files = reportDirectories(server)
      .filter((directory) => !directory.startsWith(fixture + sep))
      .flatMap(reportFiles);
    // Tests are kept from every readable report, so their problems are reported even when another one is broken.
    const tests = [];
    let problem = files.length ? undefined : "no discovery report";
    for (const file of files) {
      try {
        const module = file.slice(0, file.indexOf(`${sep}build${sep}test-case-discovery${sep}`));
        tests.push(...junitTests(readFileSync(file, "utf8")).map((test) => located(root, module, test)));
      } catch (error) {
        problem = `${relative(root, file)}: ${error.message}`;
      }
    }
    return { problem: failed ?? problem, tests };
  });
}

const discoveries = {
  vitest: discoverVitest,
  junit: discoverJunit,
  "playwright-e2e": (root) => discoverPlaywright(root, "playwright-e2e", "e2e"),
  "playwright-visual": (root) => discoverPlaywright(root, "playwright-visual", "visual"),
};

export const discover = (root, requested) => requested.map((source) => discoveries[source](root));
