export const routes = {
  home: "/",
  overview: "/overview",
  tickets: "/work/tickets",
  newTicket: "/work/tickets/new",
  ticketTypes: "/work/ticket-types",
  ticketFields: "/work/ticket-fields",
  people: "/team/people",
  groups: "/team/groups",
  roles: "/access/roles",
  accessRules: "/access/rules",
  configuration: "/system/configuration",
  userAuditLogs: "/system/audit-logs/users",
  settings: "/settings",
  account: "/account",
} as const;

export const returnToHeader = "x-taskmigo-return-to";
export const ticketPath = (id: string) => routes.tickets + "/" + encodeURIComponent(id);
export const ticketFieldPath = (id: string) => routes.ticketFields + "/" + encodeURIComponent(id);
export const ticketTypePath = (id: string) => routes.ticketTypes + "/" + encodeURIComponent(id);
export const signInPath = (returnTo: string = routes.overview) =>
  "/api/auth/login?returnTo=" + encodeURIComponent(returnTo);
export const matchesRoute = (pathname: string, route: string) => pathname === route || pathname.startsWith(route + "/");
