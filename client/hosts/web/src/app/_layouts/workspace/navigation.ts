import {
  Building2,
  ClipboardList,
  Contact,
  FileText,
  FolderKanban,
  History,
  House,
  Layers,
  Mail,
  ScrollText,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  UserRoundCheck,
  Users,
  UsersRound,
} from "lucide-react";

import { defineUIResource } from "#/internal/shared/ui-access/define.ts";
import { routeOf } from "#/internal/runtime/organization/work-organization.ts";
import { matchesRoute, routes } from "#/routes.ts";

/** What must be shown to a User to open each page of the navigation. */
export const pageResources = {
  people: defineUIResource({ id: "people.page", label: "People page", context: "instance" }),
  groups: defineUIResource({ id: "groups.page", label: "Groups page", context: "instance" }),
  roles: defineUIResource({ id: "roles.page", label: "Roles page", context: "instance" }),
  accessRules: defineUIResource({ id: "access-rules.page", label: "Access rules page", context: "instance" }),
  aclLog: defineUIResource({ id: "acl-log.page", label: "ACL log page", context: "instance" }),
  organizations: defineUIResource({ id: "organizations.page", label: "Organizations page", context: "instance" }),
  configuration: defineUIResource({ id: "configuration.page", label: "Configuration page", context: "instance" }),
  email: defineUIResource({ id: "email.page", label: "Email page", context: "instance" }),
  auditHistory: defineUIResource({ id: "audit-history.page", label: "Audit history page", context: "instance" }),
  organizationProjects: defineUIResource({ id: "projects.page", label: "Projects page", context: "organization" }),
  projectMembers: defineUIResource({ id: "project-members.page", label: "Project members page", context: "project" }),
  tickets: defineUIResource({ id: "tickets.page", label: "Tickets page", context: "work" }),
  ticketTypes: defineUIResource({ id: "ticket-types.page", label: "Ticket types page", context: "work" }),
  ticketFields: defineUIResource({ id: "ticket-fields.page", label: "Ticket fields page", context: "work" }),
  organizationPeople: defineUIResource({
    id: "organization-people.page",
    label: "People page",
    context: "organization",
  }),
  organizationDirectory: defineUIResource({
    id: "organization-directory.page",
    label: "Organization directory page",
    context: "organization",
  }),
  organizationGroups: defineUIResource({
    id: "organization-groups.page",
    label: "Organization groups page",
    context: "organization",
  }),
  organizationRoles: defineUIResource({
    id: "organization-roles.page",
    label: "Organization roles page",
    context: "organization",
  }),
  organizationRules: defineUIResource({
    id: "organization-rules.page",
    label: "Organization access rules page",
    context: "organization",
  }),
  statementPlayground: defineUIResource({
    id: "statement-playground.page",
    label: "Statement playground page",
    context: "instance",
  }),
} as const;

/** Pages about the Instance, or about all Organizations. A page with a group is listed in the Settings of its scope. */
const instanceDestinations = [
  {
    label: "people",
    href: routes.people,
    resource: pageResources.people,
    icon: Users,
  },
  {
    label: "groups",
    href: routes.groups,
    resource: pageResources.groups,
    icon: UsersRound,
  },
  {
    label: "roles",
    href: routes.roles,
    resource: pageResources.roles,
    icon: ShieldCheck,
  },
  {
    label: "accessRules",
    href: routes.accessRules,
    resource: pageResources.accessRules,
    icon: ShieldCheck,
    group: "peopleAccess",
  },
  {
    label: "aclLog",
    href: routes.aclLogs,
    resource: pageResources.aclLog,
    icon: ScrollText,
    group: "peopleAccess",
  },
  {
    label: "organizations",
    href: routes.organizations,
    resource: pageResources.organizations,
    icon: Building2,
  },
  {
    label: "configuration",
    href: routes.configuration,
    resource: pageResources.configuration,
    icon: SlidersHorizontal,
    group: "system",
  },
  {
    label: "email",
    href: routes.email,
    resource: pageResources.email,
    icon: Mail,
    group: "system",
  },
  {
    label: "auditHistory",
    href: routes.userAuditLogs,
    resource: pageResources.auditHistory,
    icon: History,
    group: "system",
  },
] as const;

/** Pages about the work of the selected Organization or Project, which are the same for both. */
const workDestinations = [
  {
    label: "tickets",
    href: routes.tickets,
    resource: pageResources.tickets,
    icon: ClipboardList,
  },
  {
    label: "ticketTypes",
    href: routes.ticketTypes,
    resource: pageResources.ticketTypes,
    icon: Layers,
    group: "ticketManagement",
  },
  {
    label: "ticketFields",
    href: routes.ticketFields,
    resource: pageResources.ticketFields,
    icon: FileText,
    group: "ticketManagement",
  },
] as const;

/** Pages about the selected Organization. */
const organizationDestinations = [
  ...workDestinations,
  {
    label: "organizationProjects",
    href: routes.organizationProjects,
    resource: pageResources.organizationProjects,
    icon: FolderKanban,
  },
  {
    label: "organizationPeople",
    href: routes.organizationPeople,
    resource: pageResources.organizationPeople,
    icon: UserRoundCheck,
  },
  {
    label: "organizationDirectory",
    href: routes.organizationDirectory,
    resource: pageResources.organizationDirectory,
    icon: Contact,
  },
  {
    label: "organizationGroups",
    href: routes.organizationGroups,
    resource: pageResources.organizationGroups,
    icon: UsersRound,
  },
  {
    label: "organizationRoles",
    href: routes.organizationRoles,
    resource: pageResources.organizationRoles,
    icon: ShieldCheck,
  },
  {
    label: "organizationRules",
    href: routes.organizationRules,
    resource: pageResources.organizationRules,
    icon: ShieldCheck,
    group: "organizationAccess",
  },
] as const;

/** Pages about the selected Project. */
const projectDestinations = [
  ...workDestinations,
  {
    label: "projectMembers",
    href: routes.projectMembers,
    resource: pageResources.projectMembers,
    icon: UserRoundCheck,
  },
] as const;

export const destinations = {
  instance: instanceDestinations,
  organization: organizationDestinations,
  project: projectDestinations,
};

export const overview = { label: "overview", href: routes.overview, icon: House } as const;

/** The Settings of each scope. */
export const settings = {
  instance: { label: "instanceSettings", href: routes.instanceSettings, icon: Settings },
  organization: { label: "organizationSettings", href: routes.organizationSettings, icon: Settings },
  project: { label: "projectSettings", href: routes.projectSettings, icon: Settings },
} as const;

/** The pages of the sidebar that stand under Team. */
export const teamRoutes: ReadonlySet<string> = new Set([
  routes.people,
  routes.groups,
  routes.roles,
  routes.organizationPeople,
  routes.organizationDirectory,
  routes.organizationGroups,
  routes.organizationRoles,
  routes.projectMembers,
]);

/** Whether an address belongs to Settings. */
export function isSettingsRoute(pathname: string) {
  const route = routeOf(pathname);

  return (
    route === settings.instance.href ||
    route === settings.organization.href ||
    route === settings.project.href ||
    [...instanceDestinations, ...organizationDestinations].some(
      (item) => "group" in item && matchesRoute(route, item.href),
    )
  );
}

export type Destination = (typeof destinations)[keyof typeof destinations][number];
export type SettingsDestination = Extract<Destination, { group: string }>;
