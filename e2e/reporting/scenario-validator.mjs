import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { activeRequirementIds } from "../../.github/policy/requirement-identity.mjs";

const testsDirectory = fileURLToPath(new URL("../tests/", import.meta.url));
const specificationDirectory = fileURLToPath(new URL("../../docs/product/", import.meta.url));

function filesUnder(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);

    return entry.isDirectory() ? filesUnder(path) : [path];
  });
}

export function specIdentity(path) {
  const match = /^([a-z]+(?:-[a-z]+)*)\/([a-z]+(?:-[a-z]+)*)\.e2e\.spec\.ts$/.exec(path);
  if (!match || /^(auth|bff|business|technical)$/.test(match[1])) return undefined;

  return { feature: match[1], group: match[2] };
}

export function scenarioGroups(test) {
  const groups = [];

  for (let suite = test.parent; suite; suite = suite.parent) {
    if (suite.type === "describe") groups.unshift(suite.title);
  }

  return groups;
}

export function validateSpecLayout(path) {
  return specIdentity(path) ? [] : ["Use tests/<feature>/<scenario-group>.e2e.spec.ts."];
}

export function validateTags(tags) {
  return tags.flatMap((tag) =>
    /^@(?:business|technical)$/i.test(tag) || /^@[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*-\d{3,}$/i.test(tag)
      ? ["Use tags for execution selection, not classification or requirement IDs: " + tag]
      : [],
  );
}

/** The smoke set stays small enough to run before anything else. Replace a scenario rather than raise the limit. */
export const smokeLimit = 8;

/** `tests` holds the path, below `tests/`, the title and the tags of each listed scenario. */
export function validateSmoke(tests) {
  const smoke = tests.filter(({ tags }) => tags.includes("@smoke"));
  const errors = smoke
    .filter(({ path }) => /^(performance|resilience)\//.test(path))
    .map(({ title }) => title + ": a @smoke scenario cannot measure time or stop pods and Redis.");
  if (smoke.length > smokeLimit) {
    errors.push(`Keep at most ${smokeLimit} @smoke scenarios, found ${smoke.length}. Replace one instead of adding.`);
  }

  return errors;
}

export function validateScenario(groups, annotations, knownIds) {
  const errors = [];
  if (!groups.length || groups.some((group) => !group.trim())) {
    errors.push("Organize scenarios under a named describe group.");
  }
  if (groups.some((group) => /^Feature\s*:/i.test(group))) {
    errors.push("Feature identity comes from the folder, not a describe title.");
  }
  const requirements = annotations.filter((annotation) => annotation.type === "requirement");

  for (const { description } of requirements) {
    if (!knownIds.has(description)) errors.push("Unknown Product Specification requirement: " + description);
  }

  return errors;
}

export function validateSteps(titles) {
  const phases = titles.map((title) => /^(Given|When|Then|And)\s+\S/.exec(title)?.[1]);
  let phase;

  for (const next of phases) {
    if (!next || (next === "And" && !phase)) return false;
    if (next === "And") continue;
    if (!phase && next !== "Given") return false;
    if (next === "Given" && phase && phase !== "Given") return false;
    if (next === "When" && phase !== "Given" && phase !== "Then") return false;
    if (next === "Then" && phase !== "When") return false;
    phase = next;
  }

  return phase === "Then";
}

export default class ScenarioValidator {
  errors = [];

  onBegin(_config, suite) {
    const knownIds = activeRequirementIds(specificationDirectory);

    for (const path of filesUnder(testsDirectory)) {
      if (path.endsWith(".feature")) this.errors.push(path + ": use native Playwright, not Gherkin.");
      if (/\.[cm]?[jt]sx?$/.test(path) && /\bwaitForTimeout\s*\(/.test(readFileSync(path, "utf8"))) {
        this.errors.push(path + ": fixed browser sleeps are prohibited.");
      }
    }

    const relativePath = (test) => relative(testsDirectory, test.location.file).split(sep).join("/");
    this.errors.push(
      ...validateSmoke(
        suite.allTests().map((test) => ({ path: relativePath(test), title: test.title, tags: test.tags })),
      ),
    );

    for (const test of suite.allTests()) {
      if (test.location.file.startsWith(join(testsDirectory, "performance") + sep)) continue;
      const path = relativePath(test);
      const errors = [
        ...validateSpecLayout(path),
        ...validateTags(test.tags),
        ...validateScenario(scenarioGroups(test), test.annotations, knownIds),
      ];

      for (const error of errors) {
        this.errors.push(test.title + ": " + error);
      }
    }
  }

  onTestEnd(test, result) {
    if (test.location.file.startsWith(join(testsDirectory, "performance") + sep)) return;
    const titles = result.steps.filter((step) => step.category === "test.step").map((step) => step.title);
    if (result.status === "passed" && !validateSteps(titles)) {
      this.errors.push(test.title + ": expected ordered Given/When/Then steps.");
    }
  }

  onEnd() {
    for (const error of this.errors) process.stderr.write("Functional E2E: " + error + "\n");

    if (this.errors.length) return { status: "failed" };
  }

  printsToStdio() {
    return true;
  }
}
