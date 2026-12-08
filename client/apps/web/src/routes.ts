export const routes = {
  home: "/",
  overview: "/overview",
  workItems: "/work/items",
  newWorkItem: "/work/items/new",
  workTypes: "/work/types",
  workFields: "/work/fields",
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
export const workItemPath = (id: string) => routes.workItems + "/" + encodeURIComponent(id);
export const workTypePath = (id: string) => routes.workTypes + "/" + encodeURIComponent(id);
export const signInPath = (returnTo: string = routes.overview) =>
  "/api/auth/login?returnTo=" + encodeURIComponent(returnTo);
export const matchesRoute = (pathname: string, route: string) => pathname === route || pathname.startsWith(route + "/");
