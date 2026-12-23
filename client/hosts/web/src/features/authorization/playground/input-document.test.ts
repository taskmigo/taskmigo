import { describe, expect, it } from "vitest";
import type { NamedTemplate } from "./attributes.ts";
import {
  completeInput,
  inspectInput,
  locateProblem,
  readInput,
  type CompletionContext,
  type InputLookups,
} from "./input-document.ts";
import { policyUse } from "./policy-assist.ts";
import { catalogOf, incident2, operations } from "./playground-fixtures.ts";

const meta = { requirement: ["AUTHORIZATION-FR-0010", "AUTHORIZATION-UI-0003"], issue: ["taskmigo/taskmigo#633"] };
const linh = { id: "0198b1c2-0000-7000-8000-000000000001", username: "linh.tran", name: "Linh Trần" };

const lookups: InputLookups = {
  users: async (typed) => [linh].filter(({ username }) => username.includes(typed)),
  templates: async () => [
    { name: "incident@3", detail: "Incident" },
    { name: "incident@2", detail: "Incident" },
  ],
  ticketTypes: async () => [{ id: "type-1", name: "Incident" }],
};

const words: CompletionContext["words"] = {
  keys: { user: "who", request: "action", template: "version", object: "resource" },
  usedByDraft: "Used by the draft",
  inTemplate: "In the Template",
  common: "Common",
  coveredByDraft: "Covered",
  otherOperations: "Other",
  comparedByDraft: "in the draft",
  noValue: "no value",
};

/** `|` marks the caret. */
async function complete(marked: string, policy = "", template?: NamedTemplate) {
  const cursor = marked.indexOf("|");
  const source = marked.replace("|", "");

  const suggestions = await completeInput(
    source,
    cursor,
    {
      operations,
      catalog: catalogOf(template),
      template,
      draft: { method: "PATCH", path: "/api/v0/tickets/.*" },
      use: policyUse(policy),
      words,
      now: new Date("2026-12-23T08:30:15.123Z"),
    },
    lookups,
  );

  return {
    labels: suggestions.map(({ label }) => label),
    details: suggestions.map(({ detail }) => detail),
    sections: suggestions.map(({ section }) => section),
    apply(label: string) {
      const chosen = suggestions.find((suggestion) => suggestion.label === label);

      return chosen && source.slice(0, chosen.start) + chosen.insertText + source.slice(chosen.end);
    },
  };
}

async function labels(...input: Parameters<typeof complete>) {
  const suggested = await complete(...input);

  return suggested.labels;
}

/** The JSON after choosing a suggestion. */
async function choose(label: string, ...input: Parameters<typeof complete>) {
  const suggested = await complete(...input);

  return suggested.apply(label);
}

const ticket = (object: string) =>
  `{"user": "linh.tran", "request": "PATCH /api/v0/tickets/t-42", "object": {${object}}}`;

function issues(source: string, template?: NamedTemplate | "missing") {
  const catalog = catalogOf(typeof template === "object" ? template : undefined);

  return inspectInput(readInput(source), { operations, catalog, template }).map(({ from, to, ...issue }) => ({
    text: source.slice(from, to),
    ...issue,
  }));
}

describe("Playground input", { meta }, () => {
  it("reads who does what to which resource", () => {
    expect(readInput(ticket('"title": "VPN", "customerImpact": null')).input).toEqual({
      user: "linh.tran",
      method: "PATCH",
      path: "/api/v0/tickets/t-42",
      // oxlint-disable-next-line unicorn/no-null
      object: { title: "VPN", customerImpact: null },
    });

    expect(readInput('{"user": "linh.tran", "request": "GET /api/v0/roles"}').input).not.toHaveProperty("object");
  });

  it.each(['{"user": "linh.tran"}', '{"user": "", "request": "GET /a"}', '{"user": "a", "request": "GET /a",}', "[]"])(
    "has nothing to run in %s",
    (source) => {
      expect(readInput(source).input).toBeUndefined();
      expect(issues(source)).not.toEqual([]);
    },
  );

  it.each([
    ['{"user" "a"}', [{ code: "syntax", problem: "colon" }]],
    ['{"user": "a" "request": "GET /a"}', [{ code: "syntax", problem: "comma" }]],
    ['{"user": "a"', [{ code: "syntax", problem: "closeBrace" }]],
    ["[]", [{ code: "notAnObject" }]],
    ['{"request": "PATCH tickets", "user": "a"}', [{ code: "requestFormat" }]],
    ['{"request": "GET /api/v0/nothing", "user": "a"}', [{ code: "operationNotFound" }]],
    ['{"request": "POST /api/v0/roles", "user": "a", "object": {}}', [{ code: "objectNotSupported" }]],
    ['{"request": "GET /api/v0/roles/1", "user": 5, "who": "a"}', [{ expected: "STRING" }, { name: "who" }]],
  ])("explains what is wrong with %s", (source, expected) => {
    expect(issues(source)).toEqual(expect.arrayContaining(expected.map((issue) => expect.objectContaining(issue))));
  });

  it("finds values that a Ticket cannot have, at their place", () => {
    expect(
      issues(
        ticket(
          '"severity": 3, "dueDate": "23/12", "createdBy": "linh", "title": null, "impact": true, "status": "a", "status": "b"',
        ),
      ),
    ).toEqual([
      { text: "3", code: "wrongType", expected: "ENUM" },
      { text: '"23/12"', code: "wrongType", expected: "DATE" },
      { text: '"linh"', code: "wrongType", expected: "UUID" },
      { text: "null", code: "notNullable", name: "title" },
      { text: '"impact"', code: "unknownAttribute", name: "impact" },
      { text: '"status"', code: "duplicateKey", name: "status" },
    ]);
  });

  it("checks custom Fields against the named Template version only", () => {
    const source = ticket('"severity": "urgent", "tags": ["api", "db"], "customerImpact": true, "dueDate": null');

    expect(issues(source)).toEqual([]);

    expect(issues(source, incident2)).toEqual([
      { text: '"urgent"', code: "unknownOption", template: "incident@2", options: "critical, high, low" },
      { text: '"db"', code: "unknownOption", template: "incident@2", options: "api, ui" },
      { text: '"customerImpact"', code: "notInTemplate", name: "customerImpact", template: "incident@2" },
    ]);

    expect(issues('{"user": "a", "request": "GET /api/v0/tickets", "template": "bug@9"}', "missing")).toEqual([
      { text: '"bug@9"', code: "templateNotFound", name: "bug@9" },
    ]);
  });

  it("places a problem reported by the server", () => {
    const document = readInput(ticket('"title": "VPN"'));
    const text = ({ from, to }: { from: number; to: number }) => document.source.slice(from, to);

    expect(text(locateProblem(document, { code: "USER_NOT_FOUND" }))).toBe('"linh.tran"');
    expect(text(locateProblem(document, { code: "ATTRIBUTE_TYPE", attribute: "title" }))).toBe('"VPN"');
    expect(text(locateProblem(document, { code: "ATTRIBUTE_REQUIRED", attribute: "status" }))).toBe('"object"');
  });
});

describe("Playground input suggestions", { meta }, () => {
  it("starts an input and offers only the parts that are missing", async () => {
    expect(await choose("{ }", "|")).toBe("{\n  \n}");
    expect(await labels("{|}")).toEqual(["user", "request", "template", "object"]);
    expect(await labels('{"user": "a", "|}')).toEqual(["request", "template", "object"]);
    expect(await labels('{"request": "POST /api/v0/roles", |}')).toEqual(["user"]);
    expect(await labels('{"request": "GET /api/v0/users", |}')).toEqual(["user", "object"]);
  });

  it("finds Users by name, and writes the identifier where the attribute holds one", async () => {
    expect(await choose("linh.tran", '{"user": "li|"}')).toBe('{"user": "linh.tran"}');
    expect(await choose("linh.tran", ticket('"createdBy": "li|"'))).toBe(ticket(`"createdBy": "${linh.id}"`));
    expect(await choose("Incident", ticket('"ticketTypeId": |'))).toBe(ticket('"ticketTypeId": "type-1"'));
  });

  it("offers the actions the draft covers first", async () => {
    const { labels, sections, apply } = await complete('{"request": "|"}');

    expect([labels[0], sections[0], sections[1]]).toEqual(["PATCH /api/v0/tickets/{ticketId}", "Covered", "Other"]);
    expect(labels).toHaveLength(operations.length);

    expect(apply("PATCH /api/v0/tickets/{ticketId}")).toBe(
      '{"request": "PATCH /api/v0/tickets/00000000-0000-7000-8000-000000000001"}',
    );
  });

  it("groups attributes by the draft, the Template and the rest, without those the Template lacks", async () => {
    const policy = 'object.severity == "critical" && object.customerImpact == true';

    expect(await complete(ticket('"title": "VPN", "|'), policy, incident2)).toMatchObject({
      labels: ["severity", "tags", "createdBy", "status", "ticketTypeId"],
      details: ["Severity · ENUM · required", "Tags · ENUM", "UUID", "STRING", "UUID"],
      sections: ["Used by the draft", "In the Template", "Common", "Common", "Common"],
    });

    expect(await labels(ticket("|"), policy)).toEqual([
      "customerImpact",
      "severity",
      "createdBy",
      "dueDate",
      "status",
      "tags",
      "ticketTypeId",
      "title",
    ]);

    expect(await labels(ticket('"Due|"'))).toEqual(["dueDate"]);
  });

  it("offers the options of the Template version, and marks the ones the draft compares with", async () => {
    const policy = 'object.severity == "low"';

    expect(await complete(ticket('"severity": "|"'), policy, incident2)).toMatchObject({
      labels: ["low", "critical", "high", "null"],
      details: ["Low · in the draft", "Critical", "High", "no value"],
    });

    expect(await labels(ticket('"severity": |'))).toContain("urgent");
  });

  it("writes a list for a Field with several options, and single options inside the list", async () => {
    expect(await choose("api", ticket('"tags": |'), "", incident2)).toBe(ticket('"tags": ["api"]'));

    expect(await choose("ui", ticket('"tags": ["api", "u|"]'), "", incident2)).toBe(ticket('"tags": ["api", "ui"]'));
  });

  it("offers values in the format of the attribute", async () => {
    expect(await labels(ticket('"customerImpact": |'))).toEqual(["true", "false", "null"]);

    expect(await labels(ticket('"dueDate": |'), 'object.dueDate < "2027-01-01"')).toEqual([
      "2027-01-01",
      "2026-12-23",
      "null",
    ]);

    expect(await labels(ticket('"title": |'), 'contains(object.title, "[LOCKED]")')).toEqual(["[LOCKED]", '""']);
  });

  it("keeps the JSON valid around the inserted text", async () => {
    expect(await labels('{"template": "inc| "user": "a"}')).toEqual(["incident@3", "incident@2"]);

    expect(await choose("incident@3", '{"template": | "user": "a"}')).toBe('{"template": "incident@3", "user": "a"}');

    expect(await choose("user", '{"us|": "a"}')).toBe('{"user": "a"}');
    expect(await choose("incident@3", '{"template": @3|}')).toBe('{"template": "incident@3"}');
  });

  it("does not offer a part again while its value is still missing", async () => {
    expect(await labels('{"user": , "|"}')).not.toContain("user");
    expect(await labels(ticket('"severity": , "|"'))).not.toContain("severity");
  });

  it("offers nothing after a finished string", async () => {
    expect(await labels('{"user": "linh.tran"|}')).toEqual([]);
  });
});
