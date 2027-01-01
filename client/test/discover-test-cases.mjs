// Writes the Test Case references that Vitest's own collection reports. It imports the test files and runs no test.
// Usage: node test/discover-test-cases.mjs <output.json> [fixture root]
import { writeFileSync } from "node:fs";
import path from "node:path";
import { createVitest } from "vitest/node";

import { isAlias } from "../../.github/policy/test-case-traceability.mjs";

const [output, fixtureRoot] = process.argv.slice(2);
if (!output) throw new Error("Pass the output file.");
const repository = path.resolve(import.meta.dirname, "../..");
// Redis tests are only listed, so their server is not started.
process.env["TEST_CASE_DISCOVERY"] = "1";

// A run whose name filter matches no test imports every file and declares every test, and runs none. Vitest's collect
// mode is not used: in a browser it keeps the module mocks of one file for the next, which then fails to load.
const options = { watch: false, includeTaskLocation: true, testNamePattern: /(?!)/, reporters: [{}] };

const vitest = await createVitest(
  "test",
  fixtureRoot ? { ...options, config: false, root: path.resolve(fixtureRoot), include: ["**/*.fixture.ts"] } : options,
);

// Metadata is the same in every browser, so one of them lists the browser tests, and Storybook stories declare none.
// Everything else is listed, so a project that is added later is not left out.
const duplicates = /^(firefox|webkit|storybook)|^chromium-touch$/;

const describe = (error) => [error.message ?? String(error), error.cause?.message].filter(Boolean).join(": ");

async function collect(specifications) {
  const { testModules, unhandledErrors } = await vitest.runTestSpecifications(specifications);
  const problems = unhandledErrors.map((error) => describe(error));
  const tests = [];
  const tagged = [];
  for (const testModule of testModules) {
    const file = path.relative(repository, testModule.moduleId).split(path.sep).join("/");
    for (const suite of [testModule, ...testModule.children.allSuites()]) {
      problems.push(...suite.errors().map((error) => `${file}: ${describe(error)}`));
    }
    for (const testCase of testModule.children.allTests()) {
      const meta = testCase.meta();
      const declared = meta.testcase;
      const valid = declared === undefined || Array.isArray(declared);
      const aliases = Object.keys(meta).filter((key) => isAlias(key));
      const features = testCase.tags.filter((tag) => tag.startsWith("feature/")).map((tag) => tag.slice(8));
      const profiles = testCase.tags.filter((tag) => tag.startsWith("browser:")).map((tag) => tag.slice(8));
      const browser = testModule.project.config.browser.enabled;

      tagged.push({
        name: `${file} › ${testCase.fullName}`,
        file,
        line: testCase.location?.line,
        features,
        browser,
        profiles,
        references: valid ? (declared ?? []) : [],
      });

      if (declared === undefined && aliases.length === 0) continue;

      tests.push({
        name: `${file} › ${testCase.fullName}`,
        file,
        line: testCase.location?.line,
        references: valid ? (declared ?? []) : [],
        ...(valid ? {} : { invalid: declared }),
        ...(aliases.length > 0 ? { aliases } : {}),
      });
    }
  }
  if (specifications.length === 0 || testModules.length < specifications.length) {
    problems.push(`collected ${testModules.length} of ${specifications.length} test modules`);
  }

  return { problems, tests, tagged };
}

try {
  const all = await vitest.globTestSpecifications();
  const specifications = all.filter(({ project }) => !duplicates.test(project.name));
  writeFileSync(output, JSON.stringify(await collect(specifications)), "utf8");
} finally {
  await vitest.close();
}
