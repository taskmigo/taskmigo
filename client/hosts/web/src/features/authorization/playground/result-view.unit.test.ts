import type { PlaygroundDraft, PlaygroundResult, PlaygroundStatement } from "@taskmigo/protocol";
import { describe, expect, it } from "vitest";
import { isStale, outcomeOf, starterSource, ticketSource } from "./playground-inputs.ts";
import { operations } from "./playground-fixtures.ts";
import { grantPaths, statementRows, visibleRows } from "./result-view.ts";
import { Features } from "../../../../../../test/tags";

const meta = { requirement: ["AUTHORIZATION-FR-0010", "AUTHORIZATION-UI-0003"] };

const draft: PlaygroundDraft = {
  effect: "deny",
  scope: "object",
  method: "PATCH",
  path: "/api/v0/tickets/.*",
  policy: 'object.severity == "critical"',
};

const administrator = { id: "r1", name: "Administrator" };
const lead = { id: "r2", name: "Incident Lead" };
const operationsGroup = { id: "g1", name: "Operations" };
const onCall = { id: "g2", name: "On-call" };

const statement = (id: string, code: string): PlaygroundStatement => ({
  id,
  code,
  effect: "ALLOW",
  scope: "OBJECT",
  target: { api: { method: "PATCH", path: ".*" } },
  policy: "true",
});

const statements = [statement("s1", "ticket_update"), statement("s2", "administrator_all")];

const evaluation = { comparesAbsent: false, decidesCurrent: false, decidesWithDraft: false, sources: [] };

const result: PlaygroundResult = {
  problems: [],
  current: { allowed: true, decidedIn: "OBJECT" },
  withDraft: { allowed: false, decidedIn: "OBJECT" },
  draftReach: "EVALUATED",
  objectEvaluated: true,
  statements: [
    { ...evaluation, statementId: "s1", outcome: "ALLOWS", decidesCurrent: true },
    { ...evaluation, statementId: "s2", outcome: "DOES_NOT_MATCH", sources: [{ role: administrator, groups: [] }] },
    { ...evaluation, outcome: "DENIES", decidesWithDraft: true },
  ],
};

describe("Statements of a result", { tags: [Features.Access], meta }, () => {
  const rows = statementRows(result, statements, draft);
  const page = { pageIndex: 0, pageSize: 10 };
  const all = { filters: [], sorting: [], pagination: page, draftName: "Draft Statement" };

  const codes = (options: Partial<typeof all> | object) =>
    visibleRows(rows, { ...all, ...options }).page.map(({ code }) => code ?? "draft");

  it("puts what decided first and describes the draft by its own content", () => {
    expect(rows.map(({ code, decides }) => [code, decides])).toEqual([
      [undefined, true],
      ["ticket_update", false],
      ["administrator_all", false],
    ]);

    expect(rows[0]).toMatchObject({ effect: "DENY", policy: draft.policy });
  });

  it("names the Statement that decides today when no draft was tested", () => {
    const { withDraft: _, ...current } = result;

    expect(statementRows(current, statements)[0]).toMatchObject({ code: "ticket_update", decides: true });
  });

  it("filters, sorts and pages one result", () => {
    expect(codes({ filters: [{ id: "code", value: "DRAFT" }] })).toEqual(["draft"]);
    expect(codes({ filters: [{ id: "effect", value: "ALLOW" }] })).toEqual(["ticket_update", "administrator_all"]);
    expect(codes({ filters: [{ id: "grantedBy", value: "admin" }] })).toEqual(["administrator_all"]);
    expect(codes({ sorting: [{ id: "code", desc: true }] })).toEqual(["ticket_update", "administrator_all", "draft"]);
    expect(codes({ pagination: { pageIndex: 1, pageSize: 2 } })).toEqual(["administrator_all"]);
  });

  it("lists a holder once with every way it reaches the User", () => {
    expect(
      grantPaths([
        { role: administrator, groups: [] },
        { role: administrator, groups: [operationsGroup, operationsGroup] },
        { role: lead, inheritedBy: administrator, groups: [operationsGroup, onCall] },
        { groups: [operationsGroup, onCall] },
        { groups: [] },
      ]),
    ).toEqual([
      {
        key: "role:r1",
        holder: { kind: "role", name: "Administrator" },
        paths: [[], [{ kind: "group", name: "Operations" }]],
      },
      {
        key: "role:r2",
        holder: { kind: "role", name: "Incident Lead" },
        paths: [
          [
            { kind: "group", name: "Operations" },
            { kind: "group", name: "On-call" },
            { kind: "role", name: "Administrator" },
          ],
        ],
      },
      { key: "group:g2", holder: { kind: "group", name: "On-call" }, paths: [[{ kind: "group", name: "Operations" }]] },
      { key: "user", holder: { kind: "user", name: "" }, paths: [[]] },
    ]);
  });
});

describe("Inputs of a test", { tags: [Features.Access], meta }, () => {
  it("compares the expected result with the decision that includes the draft", () => {
    // oxlint-disable-next-line unicorn/no-null
    const withoutDraft = { ...result, withDraft: null };

    expect(outcomeOf({ result, draft })).toBe("denied");
    expect(outcomeOf({ result: withoutDraft, draft: undefined })).toBe("allowed");
    // The server refused the draft, so the expected result was not tested.
    expect(outcomeOf({ result: withoutDraft, draft })).toBeUndefined();
  });

  it("knows a result that no longer belongs to the input or the draft", () => {
    const run = { source: "{}", draft, result, statements };

    expect(isStale(run, "{}", { ...draft })).toBe(false);
    expect(isStale(run, "{ }", draft)).toBe(true);
    expect(isStale(run, "{}", { ...draft, effect: "allow" })).toBe(true);
    expect(isStale(run, "{}")).toBe(true);
  });

  it("writes a stored Ticket with null for the Fields it has no value for", () => {
    const source = ticketSource(
      {
        ticket: {
          id: "t-42",
          ticketTypeId: "type-1",
          templateVersionId: "v2",
          title: "VPN",
          status: "OPEN",
          updatedAt: "2026-12-23T08:30:00Z",
          customFields: { severity: "critical" },
        },
        template: { id: "v2", fields: [] },
      },
      operations[1]?.attributes ?? [],
      { user: "linh.tran", request: "PATCH /api/v0/tickets/t-42", template: "incident@2" },
    );

    expect(JSON.parse(source)).toEqual({
      user: "linh.tran",
      request: "PATCH /api/v0/tickets/t-42",
      template: "incident@2",
      object: {
        // oxlint-disable-next-line unicorn/no-null -- The JSON writes a missing value as null.
        customerImpact: null,
        // oxlint-disable-next-line unicorn/no-null -- As above.
        dueDate: null,
        severity: "critical",
        status: "OPEN",
        // oxlint-disable-next-line unicorn/no-null -- As above.
        tags: null,
        ticketTypeId: "type-1",
        title: "VPN",
      },
    });
  });

  it("starts with JSON that only needs its values", () => {
    expect(JSON.parse(starterSource("GET /a"))).toEqual({ user: "", request: "GET /a", object: {} });
  });
});
