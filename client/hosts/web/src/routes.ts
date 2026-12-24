import { defaultAuthenticatedPath } from "#/internal/shared/auth-navigation.ts";

export const routes = {
  home: "/",
  overview: defaultAuthenticatedPath,
  tickets: "/work/tickets",
  newTicket: "/work/tickets/new",
  ticketTypes: "/work/ticket-types",
  ticketFields: "/work/ticket-fields",
  people: "/team/people",
  newPerson: "/team/people/new",
  groups: "/team/groups",
  roles: "/access/roles",
  accessRules: "/access/rules",
  statementPlayground: "/access/rules/playground",
  configuration: "/system/configuration",
  userAuditLogs: "/system/audit-logs/users",
  settings: "/settings",
  account: "/account",
} as const;

/** Pages of the workspace itself that the page file of an app can open. The ID of a page in an app has no dot. */
export const workspacePages = {
  "workspace.statementPlayground": routes.statementPlayground,
} as const;

export const personPath = (id: string) => routes.people + "/" + encodeURIComponent(id);
export const ticketPath = (id: string) => routes.tickets + "/" + encodeURIComponent(id);
export const ticketFieldPath = (id: string) => routes.ticketFields + "/" + encodeURIComponent(id);
export const ticketTypePath = (id: string) => routes.ticketTypes + "/" + encodeURIComponent(id);
export const matchesRoute = (pathname: string, route: string) => pathname === route || pathname.startsWith(route + "/");
