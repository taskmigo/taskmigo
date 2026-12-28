import type { RunStatementPlaygroundRequest } from "../../../generated/models.js";

const attribute = (path: string, valueType: string, nullable = false, operators = ["EQ", "NE"]) => ({
  path,
  valueType,
  nullable,
  operators,
  values: [],
});

const ticketAttributes = [
  attribute("createdBy", "UUID"),
  attribute("dueDate", "DATE", true),
  attribute("effort", "NUMBER", true),
  attribute("priority", "ENUM", true),
  attribute("status", "STRING"),
  attribute("title", "STRING", false, ["CONTAINS", "EQ", "NE"]),
];

/** The actions that the visual scenario needs, not the whole API. */
export const playgroundOperations = {
  operations: [
    { method: "GET", path: "/api/v0/tickets", organization: "DEFAULT", attributes: ticketAttributes },
    { method: "PATCH", path: "/api/v0/tickets/{ticketId}", organization: "DEFAULT", attributes: ticketAttributes },
  ],
};

const statement = (id: string, code: string, description: string, scope: "OBJECT" | "REQUEST", policy: string) => ({
  id,
  code,
  description,
  effect: "ALLOW",
  scope,
  target: { api: { method: "PATCH", path: "/api/v0/tickets/.*" } },
  policy,
});

type Named = { id: string; displayName: string };

const named = ({ id, displayName }: Named) => ({ id, name: displayName });

/** Decides like the draft of the scenario: a high priority Ticket may not be changed. It is not a policy engine. */
export function runPlayground({ draft, inputs }: RunStatementPlaygroundRequest, role: Named, group: Named) {
  const sources = [
    { role: named(role), groups: [] },
    { role: named(role), groups: [named(group)] },
  ];
  const statements = [
    statement("s1", "ticket_update_object", "Lets Developers change Tickets.", "OBJECT", "true"),
    statement("s2", "ticket_update_request", "Lets Developers call the Ticket API.", "REQUEST", "return true;"),
  ];

  return {
    statements,
    results: inputs.map(({ user, assumed, object }) => {
      const blocked = object?.["priority"] === "high";
      const evaluation = { comparesAbsent: false, decidesCurrent: false, decidesWithDraft: false, sources };

      return {
        problems: [],
        principal: { id: assumed?.id ?? "00000000-0000-4000-8000-000000000601", username: user },
        current: { allowed: true, decidedIn: "OBJECT" },
        ...(draft && { withDraft: { allowed: !blocked, decidedIn: "OBJECT" }, draftReach: "EVALUATED" }),
        objectEvaluated: true,
        statements: [
          ...(draft
            ? [{ ...evaluation, outcome: blocked ? "DENIES" : "DOES_NOT_MATCH", decidesWithDraft: blocked }]
            : []),
          {
            ...evaluation,
            statementId: "s1",
            outcome: "ALLOWS",
            decidesCurrent: true,
            decidesWithDraft: Boolean(draft) && !blocked,
          },
          { ...evaluation, statementId: "s2", outcome: "ALLOWS" },
        ],
      };
    }),
  };
}
