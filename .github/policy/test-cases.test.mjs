import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  findTest,
  gaps,
  layerOf,
  parseCases,
  readCatalogue,
  requirementsWithoutCase,
  summary,
  validateCases,
} from "./test-cases.mjs";

const parse = (...lines) => parseCases("testing/cases/tickets.md", lines.join("\n"));
const active = new Map([["TICKET-FR-0001", {}]]);
const sources = new Map([
  ["TicketTest.java", [{ path: "server/a/src/test/java/TicketTest.java", text: "void shouldSave() {}" }]],
  ["form.browser.test.tsx", [{ path: "client/hosts/web/src/form.browser.test.tsx", text: 'test("saves once"' }]],
]);
const validate = (...lines) => validateCases(parse(...lines).cases, active, sources);

test("every case in the repository is valid and names tests that exist at its layer", () => {
  const catalogue = readCatalogue(fileURLToPath(new URL("../../", import.meta.url)));
  const cases = catalogue.files.flatMap((file) => file.cases);
  assert.ok(cases.length > 0);
  assert.deepEqual(
    catalogue.files.flatMap((file) => file.errors),
    [],
  );
  assert.deepEqual(validateCases(cases, catalogue.active, catalogue.sources), []);
});

test("reads the text, requirements, layer, risk, feature and tests of a case", () => {
  const { cases, errors } = parse(
    "## Saving",
    "",
    "- [x] A Ticket (new) is saved. (TICKET-FR-0001, TICKET-FR-0002; unit; high)",
    "  - `TicketTest.shouldSave`",
    "- [ ] It is saved once. (none; feature; low)",
  );
  assert.deepEqual(errors, []);
  assert.deepEqual(cases, [
    {
      checked: true,
      feature: "Saving",
      layer: "unit",
      location: "testing/cases/tickets.md:3",
      requirements: ["TICKET-FR-0001", "TICKET-FR-0002"],
      risk: "high",
      tests: ["TicketTest.shouldSave"],
      title: "A Ticket (new) is saved.",
    },
    {
      checked: false,
      feature: "Saving",
      layer: "feature",
      location: "testing/cases/tickets.md:5",
      requirements: [],
      risk: "low",
      tests: [],
      title: "It is saved once.",
    },
  ]);
});

test("rejects a malformed case, an unknown layer or risk, and a check mark without a test", () => {
  assert.match(parse("- [ ] No details.").errors.join(), /Expected .+tickets\.md:1/);
  assert.match(parse("- [ ] Text. (none; browser; high)").errors.join(), /Unknown layer browser/);
  assert.match(parse("- [ ] Text. (none; unit; urgent)").errors.join(), /Unknown risk urgent/);
  assert.match(parse("- [x] Text. (none; unit; high)").errors.join(), /exactly when it names a test/);
  assert.match(
    parse("- [ ] Text. (none; unit; high)", "  - `TicketTest.shouldSave`").errors.join(),
    /exactly when it names a test/,
  );
});

test("rejects a test that is gone, runs at another layer, or proves a requirement that is not active", () => {
  const saved = "  - `TicketTest.shouldSave`";
  assert.deepEqual(validate("- [x] Text. (TICKET-FR-0001; unit; high)", saved), []);
  assert.match(validate("- [x] Text. (none; unit; high)", "  - `TicketTest.should`").join(), /Test not found/);
  assert.match(validate("- [x] Text. (none; e2e; high)", saved).join(), /No test at the e2e layer, only unit/);
  assert.match(validate("- [x] Text. (TICKET-FR-0009; unit; high)", saved).join(), /Not an active requirement/);
});

test("finds a test by its method or by a part of its title", () => {
  assert.equal(findTest("form.browser.test.tsx › saves once", sources).length, 1);
  assert.equal(findTest("form.browser.test.tsx › saves twice", sources).length, 0);
  assert.equal(findTest("other.test.ts › saves once", sources).length, 0);
});

test("derives the layer from where a test lives", () => {
  const paths = {
    "client/hosts/web/src/a.browser.test.tsx": "feature",
    "client/packages/auth/src/a.redis.test.ts": "integration",
    "client/packages/ui/src/a.browser.test.tsx": "component",
    "client/packages/ui/src/a.test.ts": "unit",
    "e2e/tests/ticket/a.spec.ts": "e2e",
    "e2e/visual/a.spec.ts": "visual",
    "server/a/src/test/java/AIntegrationTest.java": "integration",
    "server/a/src/test/java/ATest.java": "unit",
    ".github/policy/a.test.mjs": undefined,
  };
  for (const [path, layer] of Object.entries(paths)) assert.equal(layerOf(path), layer, path);
});

test("reports a requirement without a case once for each section", () => {
  const documents = {
    "tickets.md": "### TICKET-FR-0001 — Save\n\n**TICKET-FR-0002:** Rule.\n\n### TICKET-FR-0003 — Delete\n\nText.",
  };
  const { cases } = parse("- [ ] Text. (TICKET-FR-0002; unit; high)");
  assert.deepEqual(requirementsWithoutCase(documents, cases), ["TICKET-FR-0003"]);
});

test("counts the cases and lists the missing ones by risk", () => {
  const { cases } = parse(
    "## Saving",
    "- [ ] Second. (none; unit; low)",
    "- [ ] First. (none; e2e; high)",
    "- [x] Third. (none; unit; high)",
    "  - `TicketTest.shouldSave`",
  );
  const files = [{ name: "tickets", cases }];
  assert.match(summary(files), /\| tickets \| 3 \| 1 \| 1 \| 0 \| 1 \|\n\| \*\*Total\*\* \| 3 \| 1 \| 1 \| 0 \| 1 \|$/);
  assert.equal(gaps(files), "- high, e2e: tickets, Saving: First.\n- low, unit: tickets, Saving: Second.");
});
