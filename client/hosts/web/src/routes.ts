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
  newGroup: "/team/groups/new",
  roles: "/access/roles",
  newRole: "/access/roles/new",
  accessRules: "/access/rules",
  statementPlayground: "/access/rules/playground",
  aclLogs: "/access/logs",
  configuration: "/system/configuration",
  userAuditLogs: "/system/audit-logs/users",
  settings: "/settings",
  account: "/account",
} as const;

export const personPath = (id: string) => routes.people + "/" + encodeURIComponent(id);
export const editPersonPath = (id: string) => personPath(id) + "/edit";
export const groupPath = (id: string) => routes.groups + "/" + encodeURIComponent(id);
export const editGroupPath = (id: string) => groupPath(id) + "/edit";
export const rolePath = (id: string) => routes.roles + "/" + encodeURIComponent(id);
export const editRolePath = (id: string) => rolePath(id) + "/edit";
export const aclLogPath = (id: string) => routes.aclLogs + "/" + encodeURIComponent(id);
export const ticketPath = (id: string) => routes.tickets + "/" + encodeURIComponent(id);
export const ticketFieldPath = (id: string) => routes.ticketFields + "/" + encodeURIComponent(id);
export const ticketTypePath = (id: string) => routes.ticketTypes + "/" + encodeURIComponent(id);
export const matchesRoute = (pathname: string, route: string) => pathname === route || pathname.startsWith(route + "/");
