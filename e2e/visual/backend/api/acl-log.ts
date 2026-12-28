import type { GroupInfo, RoleInfo, UserInfo } from "../../../generated/models.js";

const requestId = (value: number) => "019b4f0a-7c31-7a52-8e1d-" + String(value).padStart(12, "0");
const ticketPath = "/api/v0/tickets/00000000-0000-4000-8000-000000000300";

const entry = (
  value: number,
  actor: UserInfo | undefined,
  method: string,
  path: string,
  status: number,
  allowed: boolean,
  decidedIn = "OBJECT",
) => ({
  id: requestId(value),
  occurredAt: new Date(Date.UTC(2026, 6, 17, 14, 30, 60 - value * 7)).toISOString(),
  actorId: actor?.id ?? "",
  actorUsername: actor?.username,
  actorName: actor?.displayName,
  method,
  path,
  status,
  allowed,
  decidedIn,
});

type Access = { people: UserInfo[]; roles: RoleInfo[]; groups: GroupInfo[] };

/** A refused update and a list in full, and the other requests around them. */
export function createAclLog({ people, roles, groups }: Access) {
  const person = (username: string) => people.find((item) => item.username === username);
  const [ada, alan, grace] = ["ada.lovelace", "alan.turing", "grace.hopper"].map((name) => person(name));

  const refused = entry(1, ada, "PATCH", ticketPath, 403, false);
  /** The newest first, like the server. */
  const entries = [
    refused,
    entry(2, ada, "GET", ticketPath, 200, true),
    entry(3, grace, "DELETE", "/api/v0/users/00000000-0000-4000-8000-000000000603", 403, false, "REQUEST"),
    entry(4, alan, "GET", "/api/v0/tickets", 200, true),
    entry(5, alan, "GET", "/api/v0/roles", 403, false, "REQUEST"),
    entry(6, grace, "POST", "/api/v0/tickets", 201, true),
    entry(7, ada, "GET", "/api/v0/users", 200, true),
    {
      ...entry(8, undefined, "GET", "/api/v0/ticket-types", 200, true),
      actorId: "00000000-0000-4000-8000-000000000699",
    },
  ];

  const named = (item: RoleInfo | GroupInfo | undefined) => ({ id: item?.id, name: item?.displayName });
  const developer = named(roles[1]);
  const engineering = named(groups[1]);

  const detail = {
    entry: refused,
    roles: [developer, named(roles[2])],
    groups: [engineering],
    object: {
      state: "FOUND",
      id: "00000000-0000-4000-8000-000000000300",
      values: { createdBy: "00000000-0000-4000-8000-000000000602", priority: "high" },
    },
    input: {
      url: `https://taskmigo.example${ticketPath}?notify=true`,
      requestHeaders: [
        { name: "accept", value: "application/json" },
        { name: "authorization", value: "***" },
        { name: "content-type", value: "application/json" },
        { name: "user-agent", value: "Mozilla/5.0 (X11; Linux x86_64) Chrome/143.0" },
      ],
      cookies: "theme=dark; taskmigo_session=***",
      body: { title: "Sign-in fails on Safari", customFields: { priority: "low", effort: 3 } },
      responseHeaders: [
        { name: "content-type", value: "application/problem+json" },
        { name: "x-request-id", value: refused.id },
      ],
    },
    statements: { tookPart: 4, didNotTakePart: 3, deciding: 1 },
  };

  const statement = (
    code: string,
    description: string,
    effect: "ALLOW" | "DENY",
    scope: "OBJECT" | "REQUEST",
    policy: string,
    result: string,
    api = { method: "PATCH", path: "/api/v0/tickets/.*" },
  ) => ({
    id: code,
    statement: { id: code, code, description, effect, scope, policy, target: { api } },
    result,
    decides: false,
    comparesAbsent: false,
    sources: [{ role: developer, groups: [] }],
  });

  const tookPart = [
    {
      ...statement(
        "ticket_high_priority_locked",
        "Only the creator of a high priority Ticket may change it.",
        "DENY",
        "OBJECT",
        'object.priority == "high"\n  && object.createdBy != principal.id',
        "DENIES",
      ),
      decides: true,
      sources: [
        { role: developer, groups: [] },
        { role: developer, groups: [engineering] },
      ],
    },
    statement("ticket_update_object", "Lets Developers change Tickets.", "ALLOW", "OBJECT", "true", "ALLOWS"),
    {
      ...statement(
        "ticket_update_request",
        "Lets Developers call the Ticket API.",
        "ALLOW",
        "REQUEST",
        "return true;",
        "ALLOWS",
      ),
      decides: true,
    },
    statement(
      "ticket_closed_locked",
      "Closed Tickets cannot be changed.",
      "DENY",
      "OBJECT",
      'object.status == "Closed"',
      "DOES_NOT_MATCH",
    ),
  ];

  const didNotTakePart = [
    statement("role_read", "Lets Reviewers see Roles.", "ALLOW", "REQUEST", "return true;", "OTHER_PATH", {
      method: "GET",
      path: "/api/v0/roles",
    }),
    statement("ticket_read_object", "Lets Developers see Tickets.", "ALLOW", "OBJECT", "true", "OTHER_METHOD", {
      method: "GET",
      path: "/api/v0/tickets(/.*)?",
    }),
    statement("ticket_delete_object", "Tickets are kept.", "DENY", "OBJECT", "true", "OTHER_METHOD", {
      method: "DELETE",
      path: "/api/v0/tickets/.*",
    }),
  ];

  const list = { method: "GET", path: "/api/v0/tickets(/.*)?" };
  const listed = {
    ...detail,
    entry: entries[3],
    roles: [developer],
    groups: [],
    object: { state: "COLLECTION", values: {} },
    input: { ...detail.input, url: "https://taskmigo.example/api/v0/tickets?page=1", body: null },
    statements: { tookPart: 3, didNotTakePart: 2, deciding: 1 },
  };
  const listedTookPart = [
    {
      ...statement(
        "ticket_read_request",
        "Lets Developers read Tickets.",
        "ALLOW",
        "REQUEST",
        "return true;",
        "ALLOWS",
        list,
      ),
      decides: true,
    },
    statement("ticket_read_object", "Lets Developers see Tickets.", "ALLOW", "OBJECT", "true", "FILTERS", list),
    statement(
      "ticket_hide_security",
      "Security Tickets are private.",
      "DENY",
      "OBJECT",
      'object.type == "security"\n  && object.createdBy != principal.id',
      "FILTERS",
      list,
    ),
  ];

  const details = [detail, listed];

  return {
    entries,
    detail: (id: string) => details.find((item) => item.entry?.id === id),
    /** @param scope limits the answer like the `object.scope` filter of the web host */
    statements(id: string, part: boolean, scope?: string) {
      const took = id === listed.entry?.id ? listedTookPart : tookPart;
      const others = didNotTakePart.filter(({ id: code }) => !took.some((item) => item.id === code));

      return (part ? took : others).filter((item) => !scope || item.statement.scope === scope);
    },
  };
}
