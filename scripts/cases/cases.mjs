/**
 * Answers a Coding Agent's questions about Test Cases with only what was asked, from the catalogue and the runners' own
 * discovery. The policy in .github/policy owns the schema, the fingerprints and the gate; this only queries them.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, sep } from "node:path";

import { parseReference, sources } from "../../.github/policy/test-case-traceability.mjs";
import { canonicalSpecification, fingerprint, parseCases, readCatalogue } from "../../.github/policy/test-cases.mjs";

const brief = (item) => ({
  id: item.id,
  title: item.title,
  layer: item.layer,
  risk: item.risk,
  requirements: item.requirements,
  features: item.features,
  ...(item.profiles?.length ? { profiles: item.profiles } : {}),
  ...(item.smoke ? { smoke: true } : {}),
  automated: item.automated,
});

export function loadCatalogue(root) {
  return readCatalogue(root);
}

export function listCases({ cases }, filters = {}) {
  const { requirement, feature, layer, risk, status, rule, file, limit } = filters;
  const found = cases.filter(
    (item) =>
      (!requirement || item.requirements.includes(requirement)) &&
      (!feature || item.features.includes(feature)) &&
      (!layer || item.layer === layer) &&
      (!risk || item.risk === risk) &&
      (!status || item.automated === (status === "automated")) &&
      (!rule || item.rule === rule) &&
      (!file || item.file.endsWith(`/${file}.feature`)),
  );
  return { total: found.length, cases: found.slice(0, limit ?? found.length).map(brief) };
}

function byId({ cases }, id) {
  const item = cases.find((candidate) => candidate.id === id);
  if (!item) throw new Error(`${id} is not an active Test Case.`);
  return item;
}

export function showCase(catalogue, id) {
  const item = byId(catalogue, id);
  const { scenario } = item;
  return {
    ...brief(item),
    rule: item.rule,
    file: `${item.file}:${item.line}`,
    fingerprint: item.fingerprint,
    reference: `testcase:${item.id}:${item.fingerprint}`,
    ...(scenario
      ? {
          steps: scenario.steps.map(({ keyword, text, table }) => ({
            keyword: keyword.trim(),
            text,
            ...(table ? { table } : {}),
          })),
          ...(scenario.examples.length ? { examples: scenario.examples } : {}),
        }
      : {}),
  };
}

/**
 * One entry for each declaration: every row of a parameterized test shares its file and line. `names` keeps the name of
 * each row, for a caller that looks for their results.
 */
function declarations(tests, names) {
  const found = new Map();
  for (const test of tests) {
    const key = JSON.stringify([test.source, test.file, test.line ?? test.name, test.fingerprint]);
    const known = found.get(key);
    if (known) {
      known.invocations += 1;
      known.names?.push(test.name);
    } else {
      found.set(key, { ...test, invocations: 1, ...(names ? { names: [test.name] } : {}) });
    }
  }
  return [...found.values()];
}

export const sourcesOfLayer = (layer) => Object.keys(sources).filter((source) => sources[source].includes(layer));

async function nativeDiscovery(root, requested) {
  const { discover } = await import("../../.github/policy/test-case-discovery.mjs");
  return discover(root, requested);
}

/**
 * The tests that declare each case, and its state. `missing` is judged only when every source that can hold the layer
 * was listed completely; otherwise the state is `incomplete-discovery`.
 */
export async function findTests(catalogue, root, ids, { requested, discover = nativeDiscovery, names } = {}) {
  const items = ids.map((id) => byId(catalogue, id));
  const needed = [...new Set(items.flatMap((item) => sourcesOfLayer(item.layer)))];
  const asked = requested?.length ? needed.filter((source) => requested.includes(source)) : needed;
  const evidence = await discover(root, asked);
  return items.map((item) => {
    const listed = evidence.flatMap(({ source, tagged = [] }) =>
      tagged.flatMap((test) =>
        test.references
          .map(parseReference)
          .filter(({ id }) => id === item.id)
          .map(({ fingerprint: declared }) => ({
            source,
            name: test.name,
            ...(test.file ? { file: test.file } : {}),
            ...(test.line ? { line: test.line } : {}),
            fingerprint: declared === item.fingerprint ? "current" : "outdated",
          })),
      ),
    );
    const tests = declarations(listed, names);
    const able = sourcesOfLayer(item.layer);
    const complete = able.every((source) => evidence.some((found) => found.source === source && found.complete));
    let state = "missing";
    if (tests.some((test) => test.fingerprint === "outdated")) state = "outdated";
    else if (tests.length) state = "implemented";
    else if (!complete) state = "incomplete-discovery";
    const problems = evidence.filter((found) => !found.complete && able.includes(found.source));
    return {
      id: item.id,
      layer: item.layer,
      state,
      tests,
      ...(problems.length ? { problems: problems.map(({ source, problem }) => ({ source, problem })) } : {}),
    };
  });
}

const git = (root, ...args) =>
  execFileSync("git", args, {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    stdio: ["ignore", "pipe", "ignore"],
  });

function catalogueAt(root, base) {
  const known = new Map();
  for (const path of git(root, "ls-tree", "-r", "--name-only", base, "--", "testing/cases").split("\n")) {
    if (!path.endsWith(".feature")) continue;
    for (const item of parseCases(path, git(root, "show", `${base}:${path}`)).cases) {
      known.set(item.id, fingerprint(canonicalSpecification(item)));
    }
  }
  return known;
}

const requirementId = /[A-Z][A-Z-]*-(?:BR|FR|UI|AC)-\d{4}/g;
const testFile = /\.(?:test|spec)\.[cm]?[jt]sx?$|Tests?\.java$/;
const declaredCase = /\b([A-Z][A-Z-]*-TC-\d{4}):[0-9a-z]{8}\b/g;

/** The requirements that hold each line: those that it names, those of its list item and those of its headings. */
function requirementsByLine(text) {
  const headings = [];
  let item = [];
  return text.split("\n").map((line) => {
    const named = line.match(requirementId) ?? [];
    const level = /^(#+) /.exec(line)?.[1].length;
    if (level) {
      headings.length = level - 1;
      headings[level - 1] = named;
      item = [];
    } else if (/^[-*] /.test(line)) item = named;
    else if (/^\S/.test(line)) item = [];
    return [...new Set([...named, ...item, ...headings.flatMap((ids) => ids ?? [])])];
  });
}

/**
 * Requirements whose text changed in the Product Specification, before or after the change. `attributed`: the files
 * where a requirement holds every changed line.
 */
function changedRequirements(root, base, files) {
  const requirements = new Set();
  const attributed = new Set();
  const tracked = new Set(git(root, "ls-tree", "-r", "--name-only", base, "--", "docs/product").split("\n"));
  for (const file of files) {
    const before = tracked.has(file) ? git(root, "show", `${base}:${file}`) : "";
    const after = existsSync(join(root, file)) ? readFileSync(join(root, file), "utf8") : "";
    const sides = [before, after].map((text) => ({ lines: text.split("\n"), held: requirementsByLine(text) }));
    // A file that Git does not track yet has no difference from the base, so all of it is new.
    const diff = tracked.has(file)
      ? git(root, "diff", "--unified=0", base, "--", file)
      : `@@ -0,0 +1,${sides[1].lines.length} @@`;
    let complete = true;
    for (const [, ...hunk] of diff.matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm)) {
      for (const [side, { lines, held }] of sides.entries()) {
        const start = Number(hunk[side * 2]) - 1;
        for (let index = start; index < start + Number(hunk[side * 2 + 1] ?? 1); index++) {
          if (!lines[index]?.trim()) continue;
          if (!held[index].length) complete = false;
          for (const id of held[index]) requirements.add(id);
        }
      }
    }
    if (complete) attributed.add(file);
  }
  return { requirements, attributed };
}

/** The directory of a changed source file, or a parent of it inside its package, that holds tests. */
function nearbyTests(file, tests) {
  for (let directory = dirname(file); directory.split("/").length >= 3; directory = dirname(directory)) {
    const found = tests.filter((test) => test.file?.startsWith(`${directory}/`));
    if (found.length) return found;
  }
  return [];
}

/**
 * Cases that a change can affect, apart by certainty. `confirmed`: the case itself changed, a requirement it names
 * changed, or a changed test file declares it. `inferred`: the features of the tests nearest to a changed source file. Files that neither explains are listed, because no selection bounds them.
 */
export async function impact(catalogue, root, base, { discover = nativeDiscovery, requested } = {}) {
  const changed = [
    ...git(root, "diff", "--name-only", "--no-renames", base).split("\n"),
    ...git(root, "ls-files", "--others", "--exclude-standard").split("\n"),
  ].filter(Boolean);
  const evidence = await discover(root, requested?.length ? requested : Object.keys(sources));
  const tests = evidence.flatMap(({ tagged = [] }) => tagged);
  const confirmed = new Map();
  const add = (target, id, reason) => target.set(id, [...new Set([...(target.get(id) ?? []), reason])]);

  const before = catalogueAt(root, base);
  for (const item of catalogue.cases) {
    if (before.get(item.id) !== item.fingerprint) add(confirmed, item.id, "specification changed");
  }
  const specification = changedRequirements(
    root,
    base,
    changed.filter((file) => file.startsWith("docs/product/")),
  );
  for (const requirement of specification.requirements) {
    for (const item of catalogue.cases) {
      if (item.requirements.includes(requirement)) add(confirmed, item.id, `${requirement} changed`);
    }
  }
  const explained = new Set(specification.attributed);
  const features = new Map();
  for (const file of changed) {
    if (file.startsWith("testing/cases/")) explained.add(file);
    // Discovery lists the tests that exist now, so a removed test file is read from the base.
    if (testFile.test(file) && !existsSync(join(root, file))) {
      explained.add(file);
      for (const [, id] of git(root, "show", `${base}:${file}`).matchAll(declaredCase)) {
        add(confirmed, id, `${file} deleted`);
      }
      continue;
    }
    const own = tests.filter((test) => test.file === file);
    const ids = own.flatMap((test) => test.references.map((reference) => parseReference(reference).id)).filter(Boolean);
    for (const id of ids) add(confirmed, id, `${file} changed`);
    if (ids.length) {
      explained.add(file);
      continue;
    }
    // A file that contributes nothing stays unexplained, so that the reader runs more than the selection.
    for (const test of own.length ? own : nearbyTests(file, tests)) {
      for (const feature of test.features) {
        explained.add(file);
        add(features, feature, file);
      }
    }
  }
  return {
    changed: changed.length,
    confirmed: [...confirmed].map(([id, reasons]) => ({ id, reasons })),
    // A feature can hold hundreds of cases: name it and its size, and let `cases list --feature` expand it.
    inferred: [...features].sort().map(([feature, files]) => ({
      feature,
      cases: catalogue.cases.filter((item) => item.features.includes(feature) && !confirmed.has(item.id)).length,
      because: files.slice(0, 3),
    })),
    unexplained: changed.filter((file) => !explained.has(file)),
    incomplete: evidence.filter((item) => !item.complete).map(({ source, problem }) => ({ source, problem })),
  };
}

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The native command that runs one listed test, and how to count the tests that it ran. */
export function runCommand(test, output) {
  if (test.source === "vitest") {
    const file = test.file.slice("client/".length);
    const names = ["unit", "integration", "color", "chromium-fine", "chromium-touch"];
    const projects = names.flatMap((name) => ["--project", name]);
    return {
      cwd: "client",
      command: "pnpm",
      args: [
        "exec",
        "vitest",
        "run",
        `${file}:${test.line}`,
        ...projects,
        "--reporter=default",
        "--reporter=json",
        `--outputFile.json=${output}`,
      ],
    };
  }
  if (test.source === "junit") {
    const [, module] = /^server\/(.+?)\/src\/test\//.exec(test.file) ?? [];
    if (!module) throw new Error(`Cannot tell the Gradle module of ${test.name}.`);
    const [type, method] = test.name.split("#");
    return {
      cwd: "server",
      command: "./gradlew",
      args: [
        "--console=plain",
        `:${module.replaceAll("/", ":")}:test`,
        "--tests",
        `${type.replaceAll("$", "*")}.${method}`,
        "--rerun",
      ],
      results: `server/${module}/build/test-results/test`,
    };
  }
  const directory = test.source === "playwright-e2e" ? "e2e" : "visual";
  return {
    cwd: directory,
    command: "pnpm",
    args: [
      "exec",
      "playwright",
      "test",
      `${escape(relative(directory, test.file).split(sep).join("/"))}:${test.line}`,
      "--reporter=list,json",
    ],
    environment: { PLAYWRIGHT_JSON_OUTPUT_FILE: output },
  };
}

/** How many tests a finished command ran. Zero means that the selection missed, whatever the exit code was. */
export function executed(test, command, output, root) {
  if (command.results) {
    const directory = join(root, command.results);
    if (!existsSync(directory)) return 0;
    return readdirSync(directory)
      .filter((name) => name.endsWith(".xml"))
      .reduce((sum, name) => {
        const suite = /<testsuite\b[^>]*\btests="(\d+)"[^>]*\bskipped="(\d+)"/.exec(
          readFileSync(join(directory, name), "utf8"),
        );
        return sum + (suite ? Number(suite[1]) - Number(suite[2]) : 0);
      }, 0);
  }
  if (!existsSync(output)) return 0;
  const report = JSON.parse(readFileSync(output, "utf8"));
  if (test.source === "vitest") return report.numPassedTests + report.numFailedTests;
  return (report.stats?.expected ?? 0) + (report.stats?.unexpected ?? 0) + (report.stats?.flaky ?? 0);
}

const firstLine = (text) =>
  String(text)
    .replace(/\u001b\[[0-9;]*m/g, "")
    .split("\n")[0]
    .slice(0, 300);

/** Why the tests of a finished command failed, as its first lines. */
export function failures(test, command, output, root) {
  if (command.results) {
    const directory = join(root, command.results);
    if (!existsSync(directory)) return [];
    return readdirSync(directory)
      .filter((name) => name.endsWith(".xml"))
      .flatMap((name) => [...readFileSync(join(directory, name), "utf8").matchAll(/<failure message="([^"]*)"/g)])
      .map(([, message]) => firstLine(message));
  }
  if (!existsSync(output)) return [];
  const report = JSON.parse(readFileSync(output, "utf8"));
  if (test.source === "vitest") {
    return (report.testResults ?? [])
      .flatMap(({ assertionResults }) => assertionResults)
      .flatMap(({ failureMessages }) => failureMessages ?? [])
      .map(firstLine);
  }
  const collect = (suite) => [
    ...(suite.specs ?? []).flatMap((spec) =>
      spec.tests.flatMap((run) => run.results.flatMap((result) => (result.error ? [result.error.message] : []))),
    ),
    ...(suite.suites ?? []).flatMap(collect),
  ];
  return (report.suites ?? []).flatMap(collect).map(firstLine);
}

/**
 * Runs every test that declares the cases. A case passes only when at least one test ran and none failed. With `red`, it
 * passes only when tests ran and failed, and the answer holds why, so that the author can tell a missing behavior from a
 * broken setup.
 */
export async function runCases(catalogue, root, ids, { requested, spawn, discover, red } = {}) {
  const found = await findTests(catalogue, root, ids, { requested, ...(discover ? { discover } : {}) });
  const directory = mkdtempSync(join(tmpdir(), "case-run-"));
  try {
    return found.map(({ id, state, tests, problems }) => {
      const runs = tests.map((test, index) => {
        const output = join(directory, `${id}-${index}.json`);
        const command = runCommand(test, output);
        if (command.results) rmSync(join(root, command.results), { recursive: true, force: true });
        const status = spawn(command, root);
        const count = executed(test, command, output, root);
        let outcome = "passed";
        if (!count) outcome = "not-executed";
        else if (status !== 0) outcome = "failed";
        const why = red && outcome === "failed" ? failures(test, command, output, root).slice(0, 3) : [];
        return { name: test.name, source: test.source, executed: count, outcome, ...(why.length ? { why } : {}) };
      });
      let outcome = ["failed", "not-executed"].find((value) => runs.some((run) => run.outcome === value));
      outcome ??= runs.length ? "passed" : "not-executed";
      // A runner that was not listed can hold an implementation that did not run.
      if (problems && outcome === "passed") outcome = "incomplete";
      if (red) {
        const ran = runs.length && runs.every((run) => run.executed);
        outcome = ran && runs.some((run) => run.outcome === "failed") ? "red" : "not-red";
      }
      return { id, state, outcome, runs, ...(problems ? { problems } : {}) };
    });
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}
