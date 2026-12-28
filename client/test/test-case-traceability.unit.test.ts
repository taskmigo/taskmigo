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
    `- [${item.checked}] TKT-001: ${item.title}\\`,
    `      \`@${item.requirement}\` \`@${item.layer}\` \`@${item.risk}\``,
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
  for (const [name, text] of Object.entries(files)) {
    writeFileSync(path.join(root, "testing/cases", name), text);
  }
  execFileSync("git", ["init", "--quiet"], { cwd: root });

  return root;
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
  id: "TKT-001",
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
  ])("changes with $part", meta("TKT-701:dRetK_Wk"), ({ change }) => {
    expect(fingerprintOf(markdown(change))).not.toBe(original);
  });

  it("keeps the fingerprint of every other case", meta("TKT-701:dRetK_Wk"), () => {
    const second = markdown().replace("TKT-001", "TKT-002").replace("## Saving\n\n", "");
    const root = catalogueRepository({ "a.md": `${markdown()}\n\n${second}` });
    const before = fingerprints(root);

    writeFileSync(path.join(root, "testing/cases/a.md"), `${markdown({ header: "name" })}\n\n${second}`);
    writeFileSync(path.join(root, "testing/cases/b.md"), markdown().replace("TKT-001", "TKT-003"));
    const after = fingerprints(root);

    expect(after["TKT-001"]).not.toBe(before["TKT-001"]);
    expect(after["TKT-002"]).toBe(before["TKT-002"]);
  });

  it("stays when the case is in another catalogue file", meta("TKT-702:1pkOn1zw"), () => {
    for (const file of ["a.md", "z.md"]) {
      expect(fingerprints(catalogueRepository({ [file]: markdown() }))).toEqual({ "TKT-001": original });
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
  ])("stays with a change of $part", meta("TKT-702:1pkOn1zw"), ({ text }) => {
    expect(fingerprintOf(text)).toBe(original);
  });

  it("is eight Base64URL characters of the SHA-256 of the canonical form", meta("TKT-702:1pkOn1zw"), () => {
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
  ])("changes when the literal %s becomes %s", meta("TKT-703:s1bQGSyu"), (before, after) => {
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
  ])("tells $division apart", meta("TKT-704:8sNRzHYh"), ({ first, second }) => {
    expect(fingerprintOf(markdown(first))).not.toBe(fingerprintOf(markdown(second)));
  });
});

describe("fingerprint lookup", () => {
  it("prints the reference that is current for the case", meta("TKT-705:mBrNKU7N"), () => {
    // A catalogue of its own, so that no change to the real one decides this test.
    const root = catalogueRepository({ "a.md": markdown() });
    cpSync(path.join(repository, ".github/policy"), path.join(root, ".github/policy"), { recursive: true });
    const policy = path.join(root, ".github/policy/test-cases.mjs");

    const lookup = (cwd: string) =>
      spawnSync(process.execPath, [policy, "--fingerprint", "TKT-001", "--mode=agent"], { cwd, encoding: "utf8" });

    const first = lookup(root);
    const second = lookup(tmpdir());

    expect(second.stdout).toBe(first.stdout);
    const found = JSON.parse(first.stdout) as { fingerprint: string; layer: string; reference: string };
    expect(found.reference).toBe(`testcase:TKT-001:${found.fingerprint}`);
    expect(found.fingerprint).toMatch(/^[A-Za-z0-9_-]{8}$/);

    const item = testCase({ fingerprint: found.fingerprint, layer: found.layer });
    const reference = found.reference.slice("testcase:".length);
    expect(validate([item], complete([implementation([reference], "a test", found.layer)]))).toEqual([]);
  });

  it.each([
    { kind: "an unknown ID", args: ["--fingerprint", "TKT-999"] },
    { kind: "a malformed ID", args: ["--fingerprint", "tkt-1"] },
    { kind: "no ID", args: ["--fingerprint"] },
  ])("fails for $kind", meta("TKT-706:mbMtQGa1"), ({ args }) => {
    const result = runCli(args);

    expect(result.status).not.toBe(0);
    expect(result.stderr).not.toBe("");
    expect(result.stdout).toBe("");
  });

  it("fails for a retired ID", meta("TKT-706:mbMtQGa1"), () => {
    expect(() => catalogue.lookupFingerprint({ cases: [], diagnostics: [] }, "TKT-002")).toThrow(
      "TKT-002 is not an active Test Case.",
    );
  });
});

describe("traceability", () => {
  it.each([
    { checked: false, references: [], expected: [] },
    { checked: true, references: [], expected: ["TC_IMPLEMENTATION_MISSING"] },
    { checked: true, references: [`TKT-001:${original}`], expected: [] },
    { checked: true, references: [`TKT-001:${outdated}`], expected: ["TC_OUTDATED"] },
    {
      checked: true,
      references: [`TKT-001:${original === original.toLowerCase() ? original.toUpperCase() : original.toLowerCase()}`],
      expected: ["TC_OUTDATED"],
    },
    { checked: false, references: [`TKT-001:${original}`], expected: ["TC_CATALOGUE_OUTDATED"] },
  ])(
    "gives $expected for checked $checked with $references",
    meta("TKT-707:mbeq9vAW"),
    ({ checked, references, expected }) => {
      const tests = references.length > 0 ? [implementation(references)] : [];
      expect(codes(validate([testCase({ checked })], complete(tests)))).toEqual(expected);
    },
  );

  it("reports an outdated implementation beside a current one, in either order", meta("TKT-708:f2AixYMv"), () => {
    const tests = [implementation([`TKT-001:${original}`], "current"), implementation([`TKT-001:${outdated}`], "old")];

    for (const order of [tests, tests.toReversed()]) {
      expect(validate([testCase()], complete(order))).toEqual([
        expect.objectContaining({ code: "TC_OUTDATED", test: "old", expected: original, actual: outdated }),
      ]);
    }
  });

  it("judges every reference of one test", meta("TKT-709:lrpkK8-B"), () => {
    const cases = [testCase(), testCase({ id: "TKT-002" })];
    const references = [`TKT-001:${original}`, `TKT-002:${outdated}`, "TKT-002:short"];

    expect(validate(cases, complete([implementation(references)]))).toEqual([
      expect.objectContaining({ code: "TC_OUTDATED", id: "TKT-002" }),
      expect.objectContaining({ code: "TC_REF_MALFORMED", actual: "TKT-002:short" }),
    ]);
  });

  it("reports every problem of one case", meta("TKT-710:feGxQ9RR"), () => {
    const test = implementation([`TKT-001:${outdated}`], "a test", "integration");

    expect(codes(validate([testCase({ checked: false })], complete([test])))).toEqual([
      "TC_CATALOGUE_OUTDATED",
      "TC_LAYER_MISMATCH",
      "TC_OUTDATED",
    ]);
  });

  it("reports a layer mismatch of a matching reference", meta("TKT-711:kL1_noQG"), () => {
    const test = implementation([`TKT-001:${original}`], "a test", "integration");

    expect(codes(validate([testCase()], complete([test])))).toEqual(["TC_LAYER_MISMATCH"]);
  });

  it("names the test of an unknown and of a retired reference", meta("TKT-712:0k78uEGU"), () => {
    const test = implementation(["TKT-998:abcdefgh", "TKT-999:abcdefgh"]);

    expect(validate([], complete([test]), ["TKT-999"])).toEqual([
      expect.objectContaining({ code: "TC_REF_UNKNOWN", id: "TKT-998", test: "a test" }),
      expect.objectContaining({ code: "TC_REF_RETIRED", id: "TKT-999", test: "a test" }),
    ]);
  });

  it.each([
    "TKT-001",
    "TKT-001:",
    "TKT-001:abcdefg",
    "TKT-001:abcdefghi",
    "TKT-001:abc+def/",
    "TKT-001: abcdefgh",
    "TKT-001:abcdefgh:x",
    "tkt-001:abcdefgh",
    "",
  ])("does not count the invalid reference %j", meta("TKT-713:ULzo1FLf"), (reference) => {
    const test = implementation([reference]);
    const [diagnostic, ...others] = validate([testCase({ checked: false })], complete([test]));

    expect(others).toEqual([]);
    expect(diagnostic).toMatchObject({ test: "a test", actual: reference });
    expect(["TC_FINGERPRINT_MISSING", "TC_REF_MALFORMED"]).toContain(diagnostic?.code);
    expect(codes(validate([testCase()], complete([test])))).toContain("TC_IMPLEMENTATION_MISSING");
  });

  it("still reports what incomplete discovery found", meta("TKT-715:DQ_lTFff"), () => {
    const found = implementation([`TKT-001:${outdated}`, "TKT-999:abcdefgh"]);
    const evidence = complete([found]).filter(({ source }) => source !== "junit");

    expect(codes(validate([testCase(), testCase({ id: "TKT-002" })], evidence))).toEqual([
      "TC_EVIDENCE_INCOMPLETE",
      "TC_OUTDATED",
      "TC_REF_UNKNOWN",
    ]);
  });

  it("changes no file, also when the reference and the checkbox are outdated", meta("TKT-718:8wAXS1hn"), () => {
    const root = catalogueRepository({ "a.md": markdown({ checked: " " }) });
    cpSync(path.join(repository, ".github/policy"), path.join(root, ".github/policy"), { recursive: true });
    const references = [`TKT-001:${outdated}`];
    const output = { problems: [], tests: [{ name: "a test", file: "client/a.test.ts", references }] };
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
    const looked = run(["--fingerprint", "TKT-001"]);
    const listed = run(["--gaps"]);

    expect(traced.status).toBe(1);
    expect(traced.stderr).toContain("TC_OUTDATED");
    expect(traced.stderr).toContain("TC_CATALOGUE_OUTDATED");
    expect([looked.status, listed.status]).toEqual([0, 0]);
    expect(snapshot(root)).toEqual(before);
  });

  it("keeps a retired ID retired", meta("TKT-719:gWocUOnY"), () => {
    const retired = new Map([["TKT-001", { id: "TKT-001", issue: 1, reason: "replaced", replacedBy: [] }]]);

    const history = (current: string[], retirements: Map<string, unknown>) =>
      codes(catalogue.validateCaseHistory(new Set(), new Set(current), retired, retirements));

    expect(history([], retired)).toEqual([]);
    expect(history([], new Map())).toEqual(["TC_RETIREMENT_CHANGED"]);
    expect(history([], new Map([["TKT-001", {}]]))).toEqual(["TC_RETIREMENT_CHANGED"]);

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
  ])("is insufficient when a runner's evidence is $state", meta("TKT-714:BEKjGYaV"), ({ evidence }) => {
    const others = complete().filter(({ source }) => source !== "vitest");

    expect(validate([testCase()], [...others, ...evidence])).toEqual([
      expect.objectContaining({ code: "TC_EVIDENCE_INCOMPLETE", file: "vitest" }),
    ]);
  });

  const failedRuns = {
    vitest: () =>
      discovery.discoverVitest(repository, (_command: string, commandArguments: string[]) => {
        writeFileSync(commandArguments.at(-1) as string, JSON.stringify({ problems: [], tests: [] }));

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
    meta("TKT-714:BEKjGYaV"),
    (runner) => {
      const evidence = failedRuns[runner]();
      const others = complete().filter(({ source }) => source !== runner);

      expect(validate([testCase()], [...others, evidence])).toEqual([
        expect.objectContaining({ code: "TC_EVIDENCE_INCOMPLETE", file: runner, actual: "node exited with 1" }),
      ]);
    },
  );

  it("is insufficient when one of several reports is cut off", meta("TKT-714:BEKjGYaV"), () => {
    const { root, write } = serverDirectory();

    const evidence = discovery.discoverJunit(root, () => {
      write("first.xml", events("unrelated"));
      write("second.xml", events("unrelated").slice(0, -20));
    }) as Evidence;

    expect(evidence.problem).toContain("cut off");
    expect(judge(evidence)).toEqual(["TC_EVIDENCE_INCOMPLETE"]);
  });

  it("removes the reports of an earlier revision", meta("TKT-714:BEKjGYaV"), () => {
    const { root, reports, write } = serverDirectory();
    write("old.xml", events(`testcase:TKT-001:${original}`));

    const evidence = discovery.discoverJunit(root, () => {}) as Evidence;

    expect(existsSync(reports)).toBe(false);
    expect(evidence.tests).toEqual([]);
    expect(judge(evidence)).toEqual(["TC_EVIDENCE_INCOMPLETE"]);
  });

  it.each([
    { state: "not readable", output: "{", failed: undefined },
    { state: "empty after an interruption", output: "", failed: "node exited with SIGINT" },
  ])("is insufficient when the output is $state", meta("TKT-714:BEKjGYaV"), ({ output, failed }) => {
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

  it("counts a test whatever its outcome would be", meta("TKT-716:XTT-Sy9N"), () => {
    const { problems, tests } = discover();

    const found = Object.fromEntries(
      tests.map(({ name, references }) => [name.split(" › references > ")[1], references]),
    );

    // One of these tests fails when it runs, one is skipped and none of them ran.
    expect(problems).toEqual([]);

    expect(found).toEqual({
      "declares two": ["TKT-901:kdy40CB8", "TKT-902:bbbbbbbb"],
      "is parameterized 1": ["TKT-903:cccccccc"],
      "is parameterized 2": ["TKT-903:cccccccc"],
      "is skipped": ["TKT-904:dddddddd"],
      fails: ["TKT-905:eeeeeeee"],
    });
  });
});
