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

/** `tests` declare a Test Case reference, and `tagged` is every listed test with the features that it declares. */
const evidence = (source, problem, tests, tagged = []) => ({
  source,
  complete: !problem,
  ...(problem ? { problem } : {}),
  tests,
  tagged,
});

/** An unreadable or cut off runner output is missing evidence, never an empty list of tests. */
function readOutput(source, failed, read) {
  try {
    const { problem, tests, tagged } = read();
    return evidence(source, problem ?? failed, tests, tagged);
  } catch (error) {
    return evidence(source, failed ?? `unreadable discovery output: ${error.message}`, []);
  }
}

export function discoverVitest(root, run = execute) {
  return withTemporaryFile((output) => {
    const failed = run("node", ["test/discover-test-cases.mjs", output], { cwd: join(root, "client") });
    return readOutput("vitest", failed, () => {
      const listing = JSON.parse(readFileSync(output, "utf8"));
      if (![listing?.problems, listing?.tests, listing?.tagged].every(Array.isArray)) {
        throw new Error("not a Vitest listing");
      }
      const { problems, tests, tagged } = listing;
      return {
        tagged,
        problem: problems.slice(0, 5).join("; ") || undefined,
        tests: tests.map((test) => ({ ...test, layer: layerOf(test.file) })),
      };
    });
  });
}

/** The features among the tags of a test, which each runner writes in its own way. */
const featuresOf = (tags, prefix) =>
  tags.filter((tag) => tag.startsWith(prefix)).map((tag) => tag.slice(prefix.length));

/** Every test of Playwright's JSON reporter output of `--list`, with the features that its tags declare. */
export function playwrightFeatures(report, root) {
  const tests = [];
  const walk = (suite) => {
    for (const spec of suite.specs ?? []) {
      const file = relative(root, join(report.config.rootDir, spec.file)).split(sep).join("/");
      const features = featuresOf(
        (spec.tags ?? []).map((tag) => tag.replace(/^@/, "")),
        "feature/",
      );
      for (const test of spec.tests) {
        const references = test.annotations.filter(({ type }) => type === "testcase");
        tests.push({
          name: `${file} › ${spec.title}`,
          file,
          line: spec.line,
          features,
          smoke: (spec.tags ?? []).some((tag) => tag.replace(/^@/, "") === "smoke"),
          references: references.map(({ description }) => description ?? ""),
        });
      }
    }
    for (const child of suite.suites ?? []) walk(child);
  };
  for (const suite of report.suites) walk(suite);
  return [...new Map(tests.map((test) => [JSON.stringify(test), test])).values()];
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
      return {
        problem: report.errors?.[0]?.message ?? empty,
        tests: playwrightTests(report, root),
        tagged: playwrightFeatures(report, root),
      };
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

/** The methods that a JUnit Platform Open Test Reporting events file starts, with their tags. */
function junitMethods(xml) {
  if (!/<\/(?:[\w-]+:)?events>\s*$/.test(xml)) throw new Error("the JUnit events file is cut off");
  return [...xml.matchAll(/<(?:[\w-]+:)?started\b([\s\S]*?)<\/(?:[\w-]+:)?started>/g)].flatMap(([, body]) => {
    const method = /<(?:[\w-]+:)?methodSource\b[^>]*>/.exec(body)?.[0];
    if (!method) return [];
    const tags = [...body.matchAll(/<(?:[\w-]+:)?tag>([\s\S]*?)<\/(?:[\w-]+:)?tag>/g)].map((tag) => decode(tag[1]));
    return [{ className: attribute(method, "className"), methodName: attribute(method, "methodName"), tags }];
  });
}

/** Every test of a JUnit events file, with the features that its tags declare. */
export function junitFeatures(xml) {
  const tests = junitMethods(xml).map(({ className, methodName, tags }) => ({
    name: `${className}#${methodName}`,
    features: featuresOf(tags, "feature/"),
    references: featuresOf(tags, "testcase:"),
  }));
  return [...new Map(tests.map((test) => [JSON.stringify(test), test])).values()];
}

/** Reads the test identifiers, tags and method sources of a JUnit Platform Open Test Reporting events file. */
export function junitTests(xml) {
  const tests = [];
  for (const { className, methodName, tags } of junitMethods(xml)) {
    const references = tags.filter((tag) => tag.startsWith("testcase:")).map((tag) => tag.slice("testcase:".length));
    const prefixes = tags.filter((tag) => tag.includes(":")).map((tag) => tag.split(":")[0]);
    const aliases = [...new Set(prefixes.filter(isAlias)), ...tags.filter(isBareReference)];
    if (tags.includes("testcase")) references.push("");
    if (!references.length && !aliases.length) continue;
    const topLevel = className.split("$")[0];
    tests.push({
      name: `${className}#${methodName}`,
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
    const tagged = [];
    let problem = files.length ? undefined : "no discovery report";
    for (const file of files) {
      try {
        const module = file.slice(0, file.indexOf(`${sep}build${sep}test-case-discovery${sep}`));
        const xml = readFileSync(file, "utf8");
        tests.push(...junitTests(xml).map((test) => located(root, module, test)));
        tagged.push(...junitFeatures(xml).map((test) => located(root, module, test)));
      } catch (error) {
        problem = `${relative(root, file)}: ${error.message}`;
      }
    }
    return { problem: failed ?? problem, tests, tagged };
  });
}

const discoveries = {
  vitest: discoverVitest,
  junit: discoverJunit,
  "playwright-e2e": (root) => discoverPlaywright(root, "playwright-e2e", "e2e"),
  "playwright-visual": (root) => discoverPlaywright(root, "playwright-visual", "visual"),
};

export const discover = (root, requested) => requested.map((source) => discoveries[source](root));
