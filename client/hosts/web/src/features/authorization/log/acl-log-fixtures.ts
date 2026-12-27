import type { AclLogDetail, AclLogStatement } from "@taskmigo/protocol";

export const requestId = "0198b1c2-0000-7000-8000-0000000000a1";

/** A refused update of a Ticket. */
export const refused: AclLogDetail = {
  entry: {
    id: requestId,
    occurredAt: "2026-12-23T14:30:05Z",
    actorId: "0198b1c2-0000-7000-8000-000000000001",
    actorUsername: "linh.tran",
    actorName: "Linh Trần",
    method: "PATCH",
    path: "/api/v0/tickets/t-42",
    status: 403,
    allowed: false,
    decidedIn: "OBJECT",
  },
  roles: [{ id: "r1", name: "Support agent" }],
  groups: [{ id: "g1", name: "Operations" }],
  object: { state: "FOUND", id: "t-42", values: { severity: "critical" } },
  input: {
    url: "https://taskmigo.test/api/v0/tickets/t-42?notify=true",
    requestHeaders: [{ name: "accept", value: "application/json" }],
    cookies: "theme=dark; session=***",
    body: { title: "VPN is down" },
    responseHeaders: [{ name: "x-request-id", value: requestId }],
  },
  statements: { tookPart: 3, didNotTakePart: 1, deciding: 1 },
};

const base = {
  comparesAbsent: false,
  decides: false,
  sources: [{ role: { id: "r1", name: "Support agent" }, groups: [] }],
};

const statement = {
  scope: "OBJECT",
  target: { api: { method: "PATCH", path: "/api/v0/tickets/.*" } },
} as const;

export const tookPart: AclLogStatement[] = [
  {
    ...base,
    id: "s1",
    statement: {
      ...statement,
      id: "s1",
      code: "ticket_critical_locked",
      description: "Critical Tickets cannot be edited.",
      effect: "DENY",
      policy: 'object.severity == "critical"',
    },
    result: "DENIES",
    decides: true,
    sources: [
      ...base.sources,
      { role: { id: "r1", name: "Support agent" }, groups: [{ id: "g1", name: "Operations" }] },
    ],
  },
  {
    ...base,
    id: "s2",
    statement: { ...statement, id: "s2", code: "ticket_update", effect: "ALLOW", policy: "true" },
    result: "ALLOWS",
  },
  {
    ...base,
    id: "s4",
    statement: {
      ...statement,
      scope: "REQUEST",
      id: "s4",
      code: "ticket_call",
      effect: "ALLOW",
      policy: "return true;",
    },
    result: "ALLOWS",
    decides: true,
  },
];

const list = { api: { method: "GET", path: "/api/v0/tickets" } };

/** What a list request applied to its objects. */
export const filters: AclLogStatement[] = [
  {
    ...base,
    id: "s5",
    statement: { id: "s5", code: "ticket_see_all", effect: "ALLOW", scope: "OBJECT", policy: "true", target: list },
    result: "FILTERS",
  },
  {
    ...base,
    id: "s6",
    statement: {
      id: "s6",
      code: "ticket_hide_security",
      effect: "DENY",
      scope: "OBJECT",
      policy: 'object.type == "security"',
      target: list,
    },
    result: "FILTERS",
  },
];

/** A refused grant: the API call and the data were allowed, the access that the request gives was not. */
export const delegation: AclLogStatement[] = [
  {
    ...base,
    id: "s7",
    statement: {
      ...statement,
      id: "s7",
      code: "administrator_delegation",
      effect: "ALLOW",
      scope: "DELEGATION",
      policy: "return !change.reachesOtherScopes;",
    },
    result: "DOES_NOT_MATCH",
  },
];

export const didNotTakePart: AclLogStatement[] = [
  {
    ...base,
    id: "s3",
    statement: {
      ...statement,
      id: "s3",
      code: "user_read",
      effect: "ALLOW",
      policy: "true",
      target: { api: { method: "GET", path: "/api/v0/users/.*" } },
    },
    result: "OTHER_PATH",
  },
];
