import { defaultAuthenticatedPath } from "#/internal/shared/auth-navigation.ts";

export const routes = {
  home: "/",
  overview: defaultAuthenticatedPath,
  tickets: "/org/tickets",
  newTicket: "/org/tickets/new",
  ticketTypes: "/org/ticket-types",
  ticketFields: "/org/ticket-fields",
  organizationPeople: "/org/members",
  organizationDirectory: "/org/directory",
  organizationGroups: "/org/groups",
  newOrganizationGroup: "/org/groups/new",
  organizationRoles: "/org/roles",
  newOrganizationRole: "/org/roles/new",
  organizationRules: "/org/access-rules",
  organizationProjects: "/org/projects",
  projectMembers: "/org/~project/members",
  projectSettings: "/org/~project/settings",
  newOrganizationRule: "/org/access-rules/new",
  people: "/instance/users",
  newPerson: "/instance/users/new",
  groups: "/instance/groups",
  newGroup: "/instance/groups/new",
  roles: "/instance/roles",
  newRole: "/instance/roles/new",
  accessRules: "/instance/access-rules",
  statementPlayground: "/instance/access-rules/playground",
  aclLogs: "/instance/access-logs",
  organizations: "/instance/organizations",
  configuration: "/instance/configuration",
  userAuditLogs: "/instance/audit-logs/users",
  instanceSettings: "/instance/settings",
  email: "/instance/settings/email",
  organizationSettings: "/org/settings",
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
export const projectMemberPath = (id: string) => routes.projectMembers + "/" + encodeURIComponent(id);
export const organizationPersonPath = (id: string) => routes.organizationPeople + "/" + encodeURIComponent(id);
export const matchesRoute = (pathname: string, route: string) => pathname === route || pathname.startsWith(route + "/");
