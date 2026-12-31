import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { discoverPlaywright, discoverVitest, junitTests, playwrightTests } from "./test-case-discovery.mjs";
import { isAlias } from "./test-case-traceability.mjs";
import {
  describeDiagnostic,
  gaps,
  layerOf,
  parseCases,
  parseCaseRetirements,
  summary,
  validateCaseHistory,
  validateCases,
} from "./test-cases.mjs";

const active = new Set(["TICKET-FR-0001"]);
const makeEntry = ({ automated = false, requirement = "TICKET-FR-0001", scenario = "", extra = "" } = {}) => {
  const tags = `@${requirement} @unit @high${automated ? " @automated" : ""}${extra}`;
  const [keyword, ...body] = scenario ? scenario.split("\n") : ["  Scenario:"];
  return [`    ${tags}`, `  ${keyword} EXAMPLE-TC-0001: A field keeps its case.`, ...body].join("\n");
};
const parse = (text) => parseCases("testing/cases/example.feature", `Feature: Example\n\n  Rule: Saving\n\n${text}\n`);

test("parses catalogue metadata and rejects tags that the schema does not have", () => {
  const result = parse(makeEntry({ automated: true }));
  assert.deepEqual(result.diagnostics, []);
  assert.deepEqual([result.cases[0].automated, result.cases[0].rule], [true, "Saving"]);
  assert.equal(parse(makeEntry()).cases[0].automated, false);
  assert.deepEqual(result.cases[0].requirements, ["TICKET-FR-0001"]);
  const scoped = parse(makeEntry({ extra: " @scope-junit-server" }));
  assert.ok(scoped.diagnostics.some(({ code }) => code === "TC_METADATA_UNKNOWN"));
});

test("parses parameterized Gherkin with its tables", () => {
  const scenario = [
    "  Scenario Outline:",
    "    Given these fields",
    "      | name |",
    "      | a\\|b |",
    '    When a Field key "<key>" is checked',
    "    Then the key is <result>",
    "    Examples:",
    "      | key      | result   |",
    "      | Priority | accepted |",
  ].join("\n");
  const result = parse(makeEntry({ scenario }));
  assert.deepEqual(result.diagnostics, []);
  const [item] = result.cases;
  assert.deepEqual(item.scenario.steps[0].table, [["name"], ["a|b"]]);
  const [{ header, rows }] = item.scenario.examples;
  assert.deepEqual([header, rows], [["key", "result"], [["Priority", "accepted"]]]);
});

test("rejects malformed catalogue identity, metadata and retirement records", () => {
  const broken = parse("    @unit @high\n    Scenario: EXAMPLE-TC-000X: broken");
  assert.ok(broken.diagnostics.some(({ code }) => code === "TC_ID_MALFORMED"));
  assert.throws(() => parseCaseRetirements('{"retired":[{"id":"EXAMPLE-TC-0001"}]}'), /Invalid or duplicate/);
  const retired = parse(makeEntry({ requirement: "TICKET-FR-0003" })).cases;
  const found = validateCases(retired, active, new Map([["TICKET-FR-0003", {}]]));
  assert.ok(found.some(({ code }) => code === "TC_REQUIREMENT_RETIRED"));
});

test("keeps retired Test Case IDs immutable and rejects silent removal", () => {
  const previous = new Map([
    ["EXAMPLE-TC-0001", { id: "EXAMPLE-TC-0001", issue: 10, reason: "merged", replacedBy: [] }],
  ]);
  assert.deepEqual(validateCaseHistory(new Set(["EXAMPLE-TC-0002"]), new Set(), new Map(), new Map()), [
    { code: "TC_ID_REMOVED", file: "testing/cases/retired-ids.json", line: 1, id: "EXAMPLE-TC-0002" },
  ]);
  const changed = validateCaseHistory(new Set(), new Set(), previous, new Map());
  assert.ok(changed.some(({ code }) => code === "TC_RETIREMENT_CHANGED"));
  assert.deepEqual(validateCaseHistory(new Set(["EXAMPLE-TC-0001"]), new Set(), previous, new Map(previous)), []);
});

test("describes an outdated implementation with both fingerprints and what to do", () => {
  const described = describeDiagnostic({
    code: "TC_OUTDATED",
    id: "EXAMPLE-TC-0001",
    test: "TicketServiceUnitTest#shouldRejectInvalidTitle",
    file: "junit",
    line: 1,
    expected: "k7P2mX9a",
    actual: "b4N8qR2x",
    hint: "Review it.",
  });
  assert.equal(
    described,
    [
      "TC_OUTDATED",
      "  Test Case: EXAMPLE-TC-0001",
      "  Implementation: TicketServiceUnitTest#shouldRejectInvalidTitle",
      "  Location: junit:1",
      "  Expected fingerprint: k7P2mX9a",
      "  Declared fingerprint: b4N8qR2x",
      "  Review it.",
    ].join("\n"),
  );
});

test("reads JUnit references once for each method, with its layer", () => {
  const started = (className, tags) =>
    [
      '<e:started id="1" name="a &amp; b"><metadata><tags>',
      ...tags.map((tag) => `<tag>${tag}</tag>`),
      `</tags></metadata><sources><java:methodSource className="${className}" methodName="keeps"/></sources>`,
      "</e:started>",
    ].join("");
  const tags = ["testcase:EXAMPLE-TC-0001:abc_-123", "requirement:TICKET-FR-0001", "tc:EXAMPLE-TC-0001"];
  const nested = started("io.example.FieldIntegrationTest$Nested", tags);
  const xml = `<e:events>${nested}${nested}${started("io.example.FieldTest", ["issue:1"])}</e:events>`;

  assert.deepEqual(junitTests(xml), [
    {
      name: "io.example.FieldIntegrationTest$Nested#keeps",
      layer: "integration",
      references: ["EXAMPLE-TC-0001:abc_-123"],
      aliases: ["tc"],
    },
  ]);
  assert.throws(() => junitTests(xml.slice(0, -5)), /cut off/);
});

test("reads Playwright annotations once for all projects", () => {
  const root = "/repository";
  const declared = { annotations: [{ type: "testcase", description: "EXAMPLE-TC-0001:abcdefgh" }] };
  const scenario = { title: "keeps its case", file: "field.e2e.spec.ts", line: 3, tests: [declared, declared] };
  const group = { title: "Field", file: "field.e2e.spec.ts", specs: [scenario] };
  const file = { title: "field.e2e.spec.ts", file: "field.e2e.spec.ts", specs: [], suites: [group] };
  const report = { config: { rootDir: join(root, "e2e/tests") }, suites: [file] };

  assert.deepEqual(playwrightTests(report, root), [
    {
      name: "e2e/tests/field.e2e.spec.ts › Field › keeps its case",
      file: "e2e/tests/field.e2e.spec.ts",
      line: 3,
      layer: "e2e",
      references: ["EXAMPLE-TC-0001:abcdefgh"],
    },
  ]);
});

test("maps test paths to layers and summarizes catalogue gaps", () => {
  assert.equal(layerOf("e2e/tests/field.e2e.spec.ts"), "e2e");
  assert.equal(layerOf("visual/screens/people.visual.spec.ts"), "visual");
  assert.equal(layerOf("client/packages/redis/src/store.integration.test.ts"), "integration");
  assert.equal(layerOf("client/packages/ui/src/theme.browser.test.tsx"), "browser");
  assert.equal(layerOf("client/hosts/web/src/field.browser.test.tsx"), "browser");
  assert.equal(layerOf("client/hosts/web/src/field.unit.test.ts"), "unit");
  assert.equal(layerOf("client/hosts/web/src/field.test.ts"), undefined);
  const item = (change) => ({ automated: false, risk: "high", layer: "unit", rule: "Saving", title: "A", ...change });
  const catalogues = [{ name: "example", cases: [item({}), item({ risk: "low", layer: "e2e" })] }];
  assert.match(summary(catalogues), /\*\*Total\*\*/);
  assert.match(gaps(catalogues), /high, unit/);
  assert.match(gaps(catalogues), /low, e2e/);
});

test("reports text that would be left out of a fingerprint", () => {
  for (const text of ["    Only for keys.", "    # only for keys"]) {
    const { diagnostics } = parse(`${makeEntry()}\n${text}`);
    assert.deepEqual(
      diagnostics.map(({ code, line }) => [code, line]),
      [["TC_GHERKIN_INVALID", 7]],
      text,
    );
  }
});

test("reports what the parser would drop above the first case or after a tag", () => {
  const codes = (text) => parseCases("testing/cases/example.feature", text).diagnostics.map(({ code }) => code);
  const noted = makeEntry().replace("@high", "@high # @automated");
  assert.deepEqual(codes(`Feature: Example\n  Rule: R\n${noted}\n`), ["TC_GHERKIN_INVALID"]);
  const misspelled = "  Scenario Outlin: EXAMPLE-TC-0002: A field stays.";
  assert.deepEqual(codes(`Feature: Example\n${misspelled}\n`), ["TC_GHERKIN_INVALID"]);
  const unknownWord = "  Scenaro: EXAMPLE-TC-0002: A field stays.";
  assert.deepEqual(codes(`Feature: Example\n${unknownWord}\n`), ["TC_GHERKIN_INVALID"]);
});

test("takes no case from a file that is not Gherkin", () => {
  const result = parse(`${makeEntry()}\n      Given a field\n\n  Some text.`);
  assert.deepEqual([result.cases, result.unreadable], [[], true]);
  assert.deepEqual(
    result.diagnostics.map(({ code, line }) => [code, line]),
    [["TC_GHERKIN_INVALID", 9]],
  );
});

test("reads an escaped backslash before the end of a table cell", () => {
  const scenario = ["  Scenario:", "    Given these values", "      | a\\\\| b |"].join("\n");
  assert.deepEqual(parse(makeEntry({ scenario })).cases[0].scenario.steps[0].table, [["a\\", "b"]]);
});

test("reports another spelling of the testcase key instead of passing over it", () => {
  for (const key of ["tc", "testCase", "Testcase", "test-case", "testcases"]) assert.ok(isAlias(key), key);
  for (const key of ["testcase", "requirement", "issue"]) assert.ok(!isAlias(key), key);

  const root = "/repository";
  const tagged = { annotations: [] };
  const scenario = {
    title: "keeps",
    file: "a.e2e.spec.ts",
    line: 1,
    tags: ["testcase:EXAMPLE-TC-0001:abcdefgh"],
    tests: [tagged],
  };
  const suite = { title: "a.e2e.spec.ts", file: "a.e2e.spec.ts", specs: [scenario] };
  const [found] = playwrightTests({ config: { rootDir: join(root, "e2e/tests") }, suites: [suite] }, root);
  assert.deepEqual(found.aliases, ["@testcase:EXAMPLE-TC-0001:abcdefgh"]);
});

test("takes the errors that a runner reports in its output as missing evidence", () => {
  const written = (report) => (command, args, options) => {
    writeFileSync(options.env?.PLAYWRIGHT_JSON_OUTPUT_FILE ?? args.at(-1), JSON.stringify(report));
  };
  const listed = { config: { rootDir: "/repository/e2e/tests" }, suites: [{ title: "a.e2e.spec.ts", specs: [] }] };
  const problem = (report) =>
    discoverPlaywright("/repository", "playwright-e2e", "e2e", { run: written(report) }).problem;

  assert.equal(problem(listed), undefined);
  assert.equal(problem({ ...listed, errors: [{ message: "cannot import" }] }), "cannot import");
  assert.equal(problem({ ...listed, suites: [] }), "no tests listed");

  const vitest = discoverVitest(
    "/repository",
    written({ problems: ["collected 1 of 2 test modules"], tests: [], tagged: [] }),
  );
  assert.deepEqual([vitest.complete, vitest.problem], [false, "collected 1 of 2 test modules"]);
});

test("reports a tag that names a case without the testcase prefix", () => {
  const xml =
    '<e:events><e:started id="1" name="t"><metadata><tags><tag>EXAMPLE-TC-0001:abcdefgh</tag></tags></metadata>' +
    '<sources><java:methodSource className="io.example.FieldTest" methodName="keeps"/></sources></e:started></e:events>';

  assert.deepEqual(junitTests(xml)[0].aliases, ["EXAMPLE-TC-0001:abcdefgh"]);
});

test("keeps a backslash in a table cell that is not a Gherkin escape", () => {
  const cells = (row) => {
    const scenario = ["  Scenario:", "    Given these values", `      | ${row} |`].join("\n");
    return parse(makeEntry({ scenario })).cases[0].scenario.steps[0].table[0];
  };
  assert.deepEqual(cells('\\d+ | \\"a | a\\|b | c\\\\d | e\\nf'), ["\\d+", '\\"a', "a|b", "c\\d", "e\nf"]);
});

test("reads a retirement group as one retirement per ID and rejects a repeated ID", () => {
  const group = (ids) => `{"issue":759,"reason":"Removed.","ids":{${ids}}}`;
  const registry = (...groups) => `{"retired":[${groups.join(",")}]}`;
  const first = '"EXAMPLE-TC-0001":["EXAMPLE-TC-0002"]';
  const entries = parseCaseRetirements(registry(group(`${first},"TKT-002":[]`)));
  assert.deepEqual(
    [...entries.values()],
    [
      { id: "EXAMPLE-TC-0001", issue: 759, reason: "Removed.", replacedBy: ["EXAMPLE-TC-0002"] },
      { id: "TKT-002", issue: 759, reason: "Removed.", replacedBy: [] },
    ],
  );
  for (const text of [registry(group(`${first},${first}`)), registry(group(first), group(first))]) {
    assert.throws(() => parseCaseRetirements(text), /Invalid or duplicate/);
  }
  assert.throws(() => parseCaseRetirements(registry(group(""))), /Invalid Test Case retirement group/);
});

test("rejects Gherkin that the catalogue format does not have, also where the parser would drop it", () => {
  const lines = (...extra) => [
    "  Scenario:",
    "    Given a field",
    "    When it is saved",
    "    Then it stays",
    ...extra,
  ];
  const header = (...after) => ["  Scenario:", ...after, ...lines().slice(1)];
  const outline = (...examples) => ["  Scenario Outline:", ...lines().slice(1, 3), "    Then <key> stays", ...examples];
  const rows = ["      | key |", "      | a   |"];
  const scenarios = {
    "a comment": lines("    # only for keys"),
    "a language comment": lines("    # language: fr"),
    "a description": header("    Only for keys."),
    "a doc string": lines('      """', "      text", '      """'),
    "a rule tag": lines("  @unit", "  Rule: other"),
    "a background": [...lines(), "  Background:", "    Given a key"],
    "a star step": lines("    * it is shown"),
    "an empty step": lines("    And "),
    "text after the last cell": lines("      | a | b"),
    "an escaped last pipe": lines("      | a \\|"),
    "a table without a step": header("      | a |"),
    "a ragged table": lines("      | a |", "      | a | b |"),
    "named examples": outline("    Examples: keys", ...rows),
    "tagged examples": outline("    @only", "    Examples:", ...rows),
    "another examples keyword": outline("    Scenarios:", ...rows),
    "a ragged examples table": outline("    Examples:", "      | key |", "      | a | b |"),
    "another scenario keyword": ["  Example:", ...lines().slice(1)],
  };
  for (const [name, scenario] of Object.entries(scenarios)) {
    const { diagnostics } = parse(makeEntry({ scenario: scenario.join("\n") }));
    assert.ok(
      diagnostics.some(({ code }) => code === "TC_GHERKIN_INVALID"),
      name,
    );
  }
});

test("asks each case to stand under a rule and to start its name with an ID", () => {
  const codes = (text) => parseCases("testing/cases/example.feature", text).diagnostics.map(({ code }) => code);
  assert.deepEqual(codes(`Feature: Example\n\n${makeEntry()}\n`), ["TC_RULE_MISSING"]);
  assert.deepEqual(codes("Feature: Example\n  Rule: R\n    Scenario: A field stays.\n"), ["TC_ID_MISSING"]);
});

test("addresses a Gherkin error with its line in the catalogue file", () => {
  const scenario = ["  Scenario:", "    Given a field", "    Whenever it is saved"].join("\n");
  const { diagnostics } = parse(makeEntry({ scenario }));
  assert.deepEqual(
    diagnostics.map(({ code, line }) => [code, line]),
    [["TC_GHERKIN_INVALID", 8]],
  );
  const described = ["  Scenario:", "", "    Only for keys.", "    When it is saved", "    Then it stays"].join("\n");
  assert.deepEqual(
    parse(makeEntry({ scenario: described })).diagnostics.map(({ line, actual }) => [line, actual]),
    [[8, "Only for keys."]],
  );
});
