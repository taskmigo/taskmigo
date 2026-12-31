// @module-tag feature/tooling

import { execFileSync, spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, onTestFinished } from "vitest";

// @ts-expect-error The policy module is executable Node JavaScript without a client type surface.
import * as catalogue from "../../.github/policy/test-cases.mjs";
// @ts-expect-error The policy module is executable Node JavaScript without a client type surface.
import * as discovery from "../../.github/policy/test-case-discovery.mjs";
// @ts-expect-error The policy module is executable Node JavaScript without a client type surface.
import * as traceability from "../../.github/policy/test-case-traceability.mjs";

const repository = path.resolve(import.meta.dirname, "../..");
const script = path.join(repository, ".github/policy/test-cases.mjs");

interface Case {
  id: string;
  checked: boolean;
  layer: string;
  fingerprint: string;
  file: string;
  line: number;
}

interface Diagnostic {
  code: string;
  id?: string;
  test?: string;
  actual?: string;
}

interface Evidence {
  source: string;
  complete: boolean;
  problem?: string;
  tests: { name: string; layer: string; references: string[] }[];
}

const specification = {
  checked: "x",
  risk: "high",
  requirement: "TICKET-FR-0001",
  layer: "unit",
  title: "A field keeps its case.",
  given: 'a field with key "a b"',
  steps: ["    When it is saved", "    Then the key stays <key>"],
  table: ["      | name  | value |", "      | key   | a     |"],
  header: "key",
  rows: ["a"],
};

function markdown(change: Partial<typeof specification> = {}) {
  const item = { ...specification, ...change };

  return [
    "## Saving",
    "",
    `- [${item.checked}] EXAMPLE-TC-0001: ${item.title}\\`,
    `      \`@feature/tickets\` \`@${item.requirement}\` \`@${item.layer}\` \`@${item.risk}\``,
    "",
    "  ```gherkin",
    "  Scenario Outline:",
    `    Given ${item.given}`,
    ...item.table,
    ...item.steps,
    "    Examples:",
    `      | ${item.header} |`,
    ...item.rows.map((row) => `      | ${row} |`),
    "  ```",
  ].join("\n");
}

/** A repository that holds these catalogue files and the product requirements that their cases name. */
function catalogueRepository(files: Record<string, string>) {
  const root = temporaryDirectory();
  cpSync(path.join(repository, "docs/product"), path.join(root, "docs/product"), { recursive: true });
  mkdirSync(path.join(root, "testing/cases"), { recursive: true });
  writeFileSync(path.join(root, "testing/cases/retired-ids.json"), '{ "retired": [] }');
  writeFileSync(path.join(root, "testing/features.json"), '{ "tickets": "Tickets" }');
  for (const [name, text] of Object.entries(files)) {
    writeFileSync(path.join(root, "testing/cases", name), text);
  }
  execFileSync("git", ["init", "--quiet"], { cwd: root });

  return root;
}

/** Copies the policy scripts, with the root packages that they import. */
function copyPolicy(root: string) {
  cpSync(path.join(repository, ".github/policy"), path.join(root, ".github/policy"), { recursive: true });
  symlinkSync(path.join(repository, "node_modules"), path.join(root, "node_modules"), "junction");
}

const fingerprints = (root: string): Record<string, string> =>
  Object.fromEntries((catalogue.readCatalogue(root).cases as Case[]).map((item) => [item.id, item.fingerprint]));

/** Every file below a directory with its content, without Git's own files. */
const snapshot = (root: string) =>
  (readdirSync(root, { recursive: true }) as string[])
    .filter((file) => !file.startsWith(".git" + path.sep) && statSync(path.join(root, file)).isFile())
    .toSorted()
    .map((file) => [file, readFileSync(path.join(root, file), "utf8")]);

function fingerprintOf(text: string): string {
  const [item] = catalogue.parseCases("testing/cases/example.md", text).cases;

  return catalogue.fingerprint(catalogue.canonicalSpecification(item));
}

const original = fingerprintOf(markdown());
const outdated = "AAAAAAAA";

const testCase = (change: Partial<Case> = {}): Case => ({
  id: "EXAMPLE-TC-0001",
  checked: true,
  layer: "unit",
  fingerprint: original,
  file: "testing/cases/example.md",
  line: 3,
  ...change,
});

const implementation = (references: string[], name = "a test", layer = "unit") => ({ name, layer, references });

const complete = (tests: Evidence["tests"] = []): Evidence[] =>
  Object.keys(traceability.sources as Record<string, string[]>).map((source) => ({
    source,
    complete: true,
    tests: source === "vitest" ? tests : [],
  }));

function validate(cases: Case[], evidence: Evidence[], retired: string[] = []): Diagnostic[] {
  return traceability.validateTraceability({
    cases,
    evidence,
    retiredCases: new Map(retired.map((id) => [id, {}])),
  }).diagnostics;
}

const codes = (diagnostics: Diagnostic[]) => diagnostics.map(({ code }) => code).toSorted();

const meta = (testcase: string) => ({ meta: { testcase: [testcase] } });

function temporaryDirectory() {
  const directory = mkdtempSync(path.join(tmpdir(), "traceability-"));
  onTestFinished(() => rmSync(directory, { recursive: true, force: true }));

  return directory;
}

const runCli = (cliArguments: string[], cwd = repository) =>
  spawnSync(process.execPath, [script, ...cliArguments], { cwd, encoding: "utf8" });

const events = (tag: string) =>
  `<e:events xmlns:e="e"><e:started id="1" name="t"><metadata><tags><tag>${tag}</tag></tags></metadata>` +
  `<sources><java:methodSource className="io.example.FieldTest" methodName="keeps"/></sources></e:started></e:events>`;

const serverDirectory = () => {
  const root = temporaryDirectory();
  const reports = path.join(root, "server/module/build/test-case-discovery/1");
  mkdirSync(path.join(root, "server"));

  const write = (file: string, text: string) => {
    mkdirSync(reports, { recursive: true });
    writeFileSync(path.join(reports, file), text);
  };

  return { root, reports, write };
};

describe("specification fingerprint", () => {
  it.each([
    { part: "one word of the title", change: { title: "A field keeps its space." } },
    { part: "the text of one step", change: { given: 'a label with key "a b"' } },
    { part: "the order of two steps", change: { steps: specification.steps.toReversed() } },
    { part: "a Data Table value", change: { table: ["      | name  | value |", "      | key   | b     |"] } },
    { part: "an Examples value", change: { rows: ["b"] } },
    { part: "an Examples column name", change: { header: "name" } },
    { part: "an added Examples row", change: { rows: ["a", "b"] } },
    { part: "the layer", change: { layer: "integration" } },
    {
      part: "the keyword of one step",
      change: { steps: ["    When it is saved", "    And the key stays <key>"] },
    },
  ])("changes with $part", meta("GENERAL-TC-0058:dRetK_Wk"), ({ change }) => {
    expect(fingerprintOf(markdown(change))).not.toBe(original);
  });

  it("keeps the fingerprint of every other case", meta("GENERAL-TC-0058:dRetK_Wk"), () => {
    const second = markdown().replace("EXAMPLE-TC-0001", "EXAMPLE-TC-0002").replace("## Saving\n\n", "");
    const root = catalogueRepository({ "a.md": `${markdown()}\n\n${second}` });
    const before = fingerprints(root);

    writeFileSync(path.join(root, "testing/cases/a.md"), `${markdown({ header: "name" })}\n\n${second}`);
    writeFileSync(path.join(root, "testing/cases/b.md"), markdown().replace("EXAMPLE-TC-0001", "EXAMPLE-TC-0003"));
    const after = fingerprints(root);

    expect(after["EXAMPLE-TC-0001"]).not.toBe(before["EXAMPLE-TC-0001"]);
    expect(after["EXAMPLE-TC-0002"]).toBe(before["EXAMPLE-TC-0002"]);
  });

  it("stays when the case is in another catalogue file", meta("GENERAL-TC-0059:1pkOn1zw"), () => {
    for (const file of ["a.md", "z.md"]) {
      expect(fingerprints(catalogueRepository({ [file]: markdown() }))).toEqual({ "EXAMPLE-TC-0001": original });
    }
  });

  it.each([
    { part: "the checkbox", text: markdown({ checked: " " }) },
    { part: "the risk", text: markdown({ risk: "low" }) },
    { part: "the requirement tags", text: markdown({ requirement: "TICKET-FR-0002" }) },
    { part: "the catalogue heading", text: markdown().replace("## Saving", "## Keeping") },
    {
      part: "the order of the tags",
      text: markdown().replace("`@TICKET-FR-0001` `@unit` `@high`", "`@high` `@unit` `@TICKET-FR-0001`"),
    },
    { part: "the indentation of the steps", text: markdown().replaceAll("    When", "        When") },
    { part: "the padding of the table", text: markdown().replace("| key   | a     |", "|key|a|") },
    { part: "blank lines between the steps", text: markdown().replace("    When", "\n\n    When") },
    { part: "the line endings", text: markdown().replaceAll("\n", "\r\n") },
    { part: "Markdown emphasis in the title", text: markdown({ title: "A **field** keeps its `case`." }) },
    { part: "spaces outside literals", text: markdown({ given: 'a  field  with key "a b"' }) },
  ])("stays with a change of $part", meta("GENERAL-TC-0059:1pkOn1zw"), ({ text }) => {
    expect(fingerprintOf(text)).toBe(original);
  });

  it("is eight Base64URL characters of the SHA-256 of the canonical form", meta("GENERAL-TC-0059:1pkOn1zw"), () => {
    expect(catalogue.fingerprint("abc")).toBe("ungWv48B");
    expect(original).toMatch(/^[A-Za-z0-9_-]{8}$/);
  });

  it.each([
    ['"a b"', '"a  b"'],
    ['"a"', '" a"'],
    ['"a"', '"a "'],
    ['"Open"', '"open"'],
    ['"a_b_c"', '"abc"'],
    ['"2 * 3 * 4"', '"2 3 4"'],
    ['"#1"', '"1"'],
  ])("changes when the literal %s becomes %s", meta("GENERAL-TC-0060:s1bQGSyu"), (before, after) => {
    expect(fingerprintOf(markdown({ given: `a value ${after}` }))).not.toBe(
      fingerprintOf(markdown({ given: `a value ${before}` })),
    );
  });

  it.each([
    {
      division: "a word between steps",
      first: { steps: ["    When it is saved now", "    Then it stays"] },
      second: { steps: ["    When it is saved", "    Then now it stays"] },
    },
    {
      division: "a word between cells",
      first: { table: ["      | a b | c |"] },
      second: { table: ["      | a | b c |"] },
    },
    {
      division: "an escaped pipe",
      first: { table: [String.raw`      | a\|b |`] },
      second: { table: ["      | a | b |"] },
    },
    { division: "an empty cell", first: { table: ["      |  | a |"] }, second: { table: ["      | a |  |"] } },
  ])("tells $division apart", meta("GENERAL-TC-0061:8sNRzHYh"), ({ first, second }) => {
    expect(fingerprintOf(markdown(first))).not.toBe(fingerprintOf(markdown(second)));
  });
});

describe("fingerprint lookup", () => {
  it("prints the reference that is current for the case", meta("GENERAL-TC-0062:AvkfXTZd"), () => {
    // A catalogue of its own, so that no change to the real one decides this test.
    const root = catalogueRepository({ "a.md": markdown() });
    copyPolicy(root);
    const policy = path.join(root, ".github/policy/test-cases.mjs");

    const lookup = (cwd: string) =>
      spawnSync(process.execPath, [policy, "--fingerprint", "EXAMPLE-TC-0001", "--mode=agent"], {
        cwd,
        encoding: "utf8",
      });

    const first = lookup(root);
    const second = lookup(tmpdir());

    expect(second.stdout).toBe(first.stdout);
    const found = JSON.parse(first.stdout) as { fingerprint: string; layer: string; reference: string };
    expect(found.reference).toBe(`testcase:EXAMPLE-TC-0001:${found.fingerprint}`);
    expect(found.fingerprint).toMatch(/^[A-Za-z0-9_-]{8}$/);

    const item = testCase({ fingerprint: found.fingerprint, layer: found.layer });
    const reference = found.reference.slice("testcase:".length);
    expect(validate([item], complete([implementation([reference], "a test", found.layer)]))).toEqual([]);
  });

  it.each([
    { kind: "an unknown ID", args: ["--fingerprint", "EXAMPLE-TC-0999"] },
    { kind: "a malformed ID", args: ["--fingerprint", "tkt-1"] },
    { kind: "no ID", args: ["--fingerprint"] },
  ])("fails for $kind", meta("GENERAL-TC-0063:mbMtQGa1"), ({ args }) => {
    const result = runCli(args);

    expect(result.status).not.toBe(0);
    expect(result.stderr).not.toBe("");
    expect(result.stdout).toBe("");
  });

  it("fails for a retired ID", meta("GENERAL-TC-0063:mbMtQGa1"), () => {
    expect(() => catalogue.lookupFingerprint({ cases: [], diagnostics: [] }, "EXAMPLE-TC-0002")).toThrow(
      "EXAMPLE-TC-0002 is not an active Test Case.",
    );
  });
});

describe("traceability", () => {
  it.each([
    { checked: false, references: [], expected: [] },
    { checked: true, references: [], expected: ["TC_IMPLEMENTATION_MISSING"] },
    { checked: true, references: [`EXAMPLE-TC-0001:${original}`], expected: [] },
    { checked: true, references: [`EXAMPLE-TC-0001:${outdated}`], expected: ["TC_OUTDATED"] },
    {
      checked: true,
      references: [
        `EXAMPLE-TC-0001:${original === original.toLowerCase() ? original.toUpperCase() : original.toLowerCase()}`,
      ],
      expected: ["TC_OUTDATED"],
    },
    { checked: false, references: [`EXAMPLE-TC-0001:${original}`], expected: ["TC_CATALOGUE_OUTDATED"] },
  ])(
    "gives $expected for checked $checked with $references",
    meta("GENERAL-TC-0064:mbeq9vAW"),
    ({ checked, references, expected }) => {
      const tests = references.length > 0 ? [implementation(references)] : [];
      expect(codes(validate([testCase({ checked })], complete(tests)))).toEqual(expected);
    },
  );

  it(
    "reports an outdated implementation beside a current one, in either order",
    meta("GENERAL-TC-0065:f2AixYMv"),
    () => {
      const tests = [
        implementation([`EXAMPLE-TC-0001:${original}`], "current"),
        implementation([`EXAMPLE-TC-0001:${outdated}`], "old"),
      ];

      for (const order of [tests, tests.toReversed()]) {
        expect(validate([testCase()], complete(order))).toEqual([
          expect.objectContaining({ code: "TC_OUTDATED", test: "old", expected: original, actual: outdated }),
        ]);
      }
    },
  );

  it("judges every reference of one test", meta("GENERAL-TC-0066:P2biTSOF"), () => {
    const cases = [testCase(), testCase({ id: "EXAMPLE-TC-0002" })];
    const references = [`EXAMPLE-TC-0001:${original}`, `EXAMPLE-TC-0002:${outdated}`, "EXAMPLE-TC-0002:short"];

    expect(validate(cases, complete([implementation(references)]))).toEqual([
      expect.objectContaining({ code: "TC_OUTDATED", id: "EXAMPLE-TC-0002" }),
      expect.objectContaining({ code: "TC_REF_MALFORMED", actual: "EXAMPLE-TC-0002:short" }),
    ]);
  });

  it("reports every problem of one case", meta("GENERAL-TC-0067:feGxQ9RR"), () => {
    const test = implementation([`EXAMPLE-TC-0001:${outdated}`], "a test", "integration");

    expect(codes(validate([testCase({ checked: false })], complete([test])))).toEqual([
      "TC_CATALOGUE_OUTDATED",
      "TC_LAYER_MISMATCH",
      "TC_OUTDATED",
    ]);
  });

  it("reports a layer mismatch of a matching reference", meta("GENERAL-TC-0068:kL1_noQG"), () => {
    const test = implementation([`EXAMPLE-TC-0001:${original}`], "a test", "integration");

    expect(codes(validate([testCase()], complete([test])))).toEqual(["TC_LAYER_MISMATCH"]);
  });

  it("names the test of an unknown and of a retired reference", meta("GENERAL-TC-0069:0k78uEGU"), () => {
    const test = implementation(["EXAMPLE-TC-0998:abcdefgh", "EXAMPLE-TC-0999:abcdefgh"]);

    expect(validate([], complete([test]), ["EXAMPLE-TC-0999"])).toEqual([
      expect.objectContaining({ code: "TC_REF_UNKNOWN", id: "EXAMPLE-TC-0998", test: "a test" }),
      expect.objectContaining({ code: "TC_REF_RETIRED", id: "EXAMPLE-TC-0999", test: "a test" }),
    ]);
  });

  it.each([
    "EXAMPLE-TC-0001",
    "EXAMPLE-TC-0001:",
    "EXAMPLE-TC-0001:abcdefg",
    "EXAMPLE-TC-0001:abcdefghi",
    "EXAMPLE-TC-0001:abc+def/",
    "EXAMPLE-TC-0001: abcdefgh",
    "EXAMPLE-TC-0001:abcdefgh ",
    "EXAMPLE-TC-0001:abcdefgh:x",
    "example-tc-0001:abcdefgh",
    "",
  ])("does not count the invalid reference %j", meta("GENERAL-TC-0070:vPVByxxC"), (reference) => {
    const test = implementation([reference]);
    const [diagnostic, ...others] = validate([testCase({ checked: false })], complete([test]));

    expect(others).toEqual([]);
    expect(diagnostic).toMatchObject({ test: "a test", actual: reference });
    expect(["TC_FINGERPRINT_MISSING", "TC_REF_MALFORMED"]).toContain(diagnostic?.code);
    expect(codes(validate([testCase()], complete([test])))).toContain("TC_IMPLEMENTATION_MISSING");
  });

  it("still reports what incomplete discovery found", meta("GENERAL-TC-0072:DQ_lTFff"), () => {
    const found = implementation([`EXAMPLE-TC-0001:${outdated}`, "EXAMPLE-TC-0999:abcdefgh"]);
    const evidence = complete([found]).filter(({ source }) => source !== "junit");

    expect(codes(validate([testCase(), testCase({ id: "EXAMPLE-TC-0002" })], evidence))).toEqual([
      "TC_EVIDENCE_INCOMPLETE",
      "TC_OUTDATED",
      "TC_REF_UNKNOWN",
    ]);
  });

  it("changes no file, also when the reference and the checkbox are outdated", meta("GENERAL-TC-0075:8wAXS1hn"), () => {
    const root = catalogueRepository({ "a.md": markdown({ checked: " " }) });
    copyPolicy(root);
    const references = [`EXAMPLE-TC-0001:${outdated}`];
    const output = { problems: [], tests: [{ name: "a test", file: "client/a.test.ts", references }], tagged: [] };
    // Stands in for Vitest's collection, so that the command judges a known reference.
    mkdirSync(path.join(root, "client/test"), { recursive: true });

    writeFileSync(
      path.join(root, "client/test/discover-test-cases.mjs"),
      `import { writeFileSync } from "node:fs";\nwriteFileSync(process.argv[2], ${JSON.stringify(JSON.stringify(output))});\n`,
    );

    const before = snapshot(root);

    const run = (cliArguments: string[]) =>
      spawnSync(process.execPath, [path.join(root, ".github/policy/test-cases.mjs"), ...cliArguments], {
        encoding: "utf8",
      });

    const traced = run(["--source=vitest"]);
    const looked = run(["--fingerprint", "EXAMPLE-TC-0001"]);
    const listed = run(["--gaps"]);

    expect(traced.status).toBe(1);
    expect(traced.stderr).toContain("TC_OUTDATED");
    expect(traced.stderr).toContain("TC_CATALOGUE_OUTDATED");
    expect([looked.status, listed.status]).toEqual([0, 0]);
    expect(snapshot(root)).toEqual(before);
  });

  it("keeps a retired ID retired", meta("GENERAL-TC-0076:gWocUOnY"), () => {
    const retired = new Map([
      ["EXAMPLE-TC-0001", { id: "EXAMPLE-TC-0001", issue: 1, reason: "replaced", replacedBy: [] }],
    ]);

    const history = (current: string[], retirements: Map<string, unknown>) =>
      codes(catalogue.validateCaseHistory(new Set(), new Set(current), retired, retirements));

    expect(history([], retired)).toEqual([]);
    expect(history([], new Map())).toEqual(["TC_RETIREMENT_CHANGED"]);
    expect(history([], new Map([["EXAMPLE-TC-0001", {}]]))).toEqual(["TC_RETIREMENT_CHANGED"]);

    expect(
      codes(catalogue.validateCases([{ ...testCase(), requirements: [] }], new Set(), new Map(), retired)),
    ).toEqual(["TC_ID_RETIRED_REUSE"]);
  });
});

describe("discovery evidence", () => {
  const judge = (evidence: Evidence) => {
    const others = complete().filter(({ source }) => source !== evidence.source);

    return codes(validate([testCase()], [...others, evidence]));
  };

  it.each([
    { state: "absent", evidence: [] as Evidence[] },
    { state: "failed to load a file", evidence: [{ source: "vitest", complete: false, problem: "x", tests: [] }] },
  ])("is insufficient when a runner's evidence is $state", meta("GENERAL-TC-0071:BEKjGYaV"), ({ evidence }) => {
    const others = complete().filter(({ source }) => source !== "vitest");

    expect(validate([testCase()], [...others, ...evidence])).toEqual([
      expect.objectContaining({ code: "TC_EVIDENCE_INCOMPLETE", file: "vitest" }),
    ]);
  });

  const failedRuns = {
    vitest: () =>
      discovery.discoverVitest(repository, (_command: string, commandArguments: string[]) => {
        writeFileSync(commandArguments.at(-1) as string, JSON.stringify({ problems: [], tests: [], tagged: [] }));

        return "node exited with 1";
      }) as Evidence,
    junit: () => {
      const { root, write } = serverDirectory();

      return discovery.discoverJunit(root, () => {
        write("report.xml", events("unrelated"));

        return "node exited with 1";
      }) as Evidence;
    },
  };

  it.each(["vitest", "junit"] as const)(
    "is insufficient when a readable %s report comes from a failed run",
    meta("GENERAL-TC-0071:BEKjGYaV"),
    (runner) => {
      const evidence = failedRuns[runner]();
      const others = complete().filter(({ source }) => source !== runner);

      expect(validate([testCase()], [...others, evidence])).toEqual([
        expect.objectContaining({ code: "TC_EVIDENCE_INCOMPLETE", file: runner, actual: "node exited with 1" }),
      ]);
    },
  );

  it("is insufficient when one of several reports is cut off", meta("GENERAL-TC-0071:BEKjGYaV"), () => {
    const { root, write } = serverDirectory();

    const evidence = discovery.discoverJunit(root, () => {
      write("first.xml", events("unrelated"));
      write("second.xml", events("unrelated").slice(0, -20));
    }) as Evidence;

    expect(evidence.problem).toContain("cut off");
    expect(judge(evidence)).toEqual(["TC_EVIDENCE_INCOMPLETE"]);
  });

  it("removes the reports of an earlier revision", meta("GENERAL-TC-0071:BEKjGYaV"), () => {
    const { root, reports, write } = serverDirectory();
    write("old.xml", events(`testcase:EXAMPLE-TC-0001:${original}`));

    const evidence = discovery.discoverJunit(root, () => {}) as Evidence;

    expect(existsSync(reports)).toBe(false);
    expect(evidence.tests).toEqual([]);
    expect(judge(evidence)).toEqual(["TC_EVIDENCE_INCOMPLETE"]);
  });

  it.each([
    { state: "not readable", output: "{", failed: undefined },
    { state: "empty after an interruption", output: "", failed: "node exited with SIGINT" },
  ])("is insufficient when the output is $state", meta("GENERAL-TC-0071:BEKjGYaV"), ({ output, failed }) => {
    const evidence = discovery.discoverVitest(repository, (_command: string, commandArguments: string[]) => {
      writeFileSync(commandArguments.at(-1) as string, output);

      return failed;
    }) as Evidence;

    expect(judge(evidence)).toEqual(["TC_EVIDENCE_INCOMPLETE"]);
  });
});

describe("Vitest discovery", () => {
  const root = path.join(import.meta.dirname, "traceability-fixture");

  function discover() {
    const output = path.join(temporaryDirectory(), "discovery.json");

    execFileSync(process.execPath, ["test/discover-test-cases.mjs", output, root], {
      cwd: path.join(repository, "client"),
      stdio: "pipe",
    });

    return JSON.parse(readFileSync(output, "utf8")) as {
      problems: string[];
      tests: { name: string; references: string[] }[];
    };
  }

  it("counts a test whatever its outcome would be", meta("GENERAL-TC-0073:XTT-Sy9N"), () => {
    const { problems, tests } = discover();

    const found = Object.fromEntries(
      tests.map(({ name, references }) => [name.split(" › references > ")[1], references]),
    );

    // One of these tests fails when it runs, one is skipped and none of them ran.
    expect(problems).toEqual([]);

    expect(found).toEqual({
      "declares two": ["EXAMPLE-TC-0901:kdy40CB8", "EXAMPLE-TC-0902:bbbbbbbb"],
      "is parameterized 1": ["EXAMPLE-TC-0903:cccccccc"],
      "is parameterized 2": ["EXAMPLE-TC-0903:cccccccc"],
      "is skipped": ["EXAMPLE-TC-0904:dddddddd"],
      fails: ["EXAMPLE-TC-0905:eeeeeeee"],
    });
  });
});

const caseWithId = (id: string) => markdown().replace("EXAMPLE-TC-0001", id);

const parseWithId = (id: string) => catalogue.parseCases("testing/cases/example.md", caseWithId(id));

describe("IDs named after their catalogue file", () => {
  it.each(["EXAMPLE-TC-0001", "TICKET-SCREENS-TC-0001", "OAUTH2-TC-0001", "EXAMPLE-TC-10000"])(
    "[#759] accepts %s and its reference",
    meta("GENERAL-TC-0080:xDnDRGJL"),
    (id) => {
      const { cases, diagnostics } = parseWithId(id);

      expect(diagnostics).toEqual([]);
      expect(catalogue.lookupFingerprint({ cases, diagnostics }, id).id).toBe(id);
      expect(validate([testCase({ id })], complete([implementation([`${id}:${original}`])]))).toEqual([]);
    },
  );

  it(
    "[#759] asks a new case for the name of its file and lets a moved case keep its ID",
    { meta: { testcase: ["GENERAL-TC-0081:ul_p6me8", "GENERAL-TC-0080:xDnDRGJL"] } },
    () => {
      const root = catalogueRepository({ "other.md": caseWithId("OTHER-TC-0001") });
      copyPolicy(root);
      const git = (...arguments_: string[]) => execFileSync("git", arguments_, { cwd: root, encoding: "utf8" }).trim();

      git("add", ".");
      git("-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "--quiet", "--no-gpg-sign", "-m", "base");

      const base = git("rev-parse", "HEAD");

      const check = () =>
        spawnSync(process.execPath, [path.join(root, ".github/policy/test-cases.mjs"), "--mode=agent"], {
          cwd: root,
          encoding: "utf8",
          env: { ...process.env, TEST_CASE_BASE: base },
        });

      git("rm", "--quiet", "testing/cases/other.md");
      writeFileSync(path.join(root, "testing/cases/example.md"), caseWithId("OTHER-TC-0001"));
      // A new case of a file with a hyphen in its name, and one past 9999.

      writeFileSync(
        path.join(root, "testing/cases/ticket-screens.md"),
        ["TICKET-SCREENS-TC-0001", "TICKET-SCREENS-TC-10000"].map((id) => caseWithId(id)).join("\n\n"),
      );

      expect(check().status).toBe(0);

      writeFileSync(
        path.join(root, "testing/cases/new.md"),
        ["OTHER-TC-0002", "TKT-002"].map((id) => caseWithId(id)).join("\n\n"),
      );

      const rejected = check();

      expect(rejected.status).toBe(1);
      expect(rejected.stdout).toMatch(/"TC_ID_PREFIX".*"OTHER-TC-0002"/);
      expect(rejected.stdout).toMatch(/"TC_ID_MALFORMED".*"TKT-002"/);
    },
  );

  it(
    "[#759] leads from each old ID to one new ID and keeps the old one retired",
    meta("GENERAL-TC-0082:HLWFh3lr"),
    () => {
      const { cases, retiredCases } = catalogue.readCatalogue(repository) as {
        cases: Case[];
        retiredCases: Map<string, { replacedBy: string[] }>;
      };

      const renamed = [...retiredCases].filter(([id]) => id.startsWith("TKT-"));
      const targets = renamed.flatMap(([, { replacedBy }]) => replacedBy);
      const known = new Set([...cases.map(({ id }) => id), ...retiredCases.keys()]);

      expect(renamed.length).toBeGreaterThan(0);
      expect(renamed.every(([, { replacedBy }]) => replacedBy.length === 1)).toBe(true);
      expect(new Set(targets).size).toBe(renamed.length);
      expect(targets.filter((id) => !known.has(id))).toEqual([]);
      expect(codes(validate(cases, complete([implementation([`TKT-001:${original}`])])))).toContain("TC_REF_MALFORMED");
      expect(codes(parseWithId("TKT-001").diagnostics)).toEqual(["TC_ID_MALFORMED"]);
    },
  );

  it("[#759] still reads a retirement recorded with old IDs", meta("GENERAL-TC-0083:A-ORMoa7"), () => {
    const entry = { id: "TKT-798", issue: 721, reason: "split", replacedBy: ["TKT-913"] };

    expect(catalogue.parseCaseRetirements(JSON.stringify({ retired: [entry] })).get("TKT-798")).toEqual(entry);
  });
});
