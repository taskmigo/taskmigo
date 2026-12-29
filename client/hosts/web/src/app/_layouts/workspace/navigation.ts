import {
  Building2,
  ClipboardList,
  FileText,
  History,
  House,
  Layers,
  ScrollText,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  UserRoundCheck,
  Users,
  UsersRound,
} from "lucide-react";

import { defineUIResource } from "#/internal/shared/ui-access/define.ts";
import { matchesRoute, routes } from "#/routes.ts";

/** Pages about the Instance, or about all Organizations. */
const instanceDestinations = [
  {
    label: "people",
    href: routes.people,
    capability: "users",
    resource: defineUIResource({ id: "people.page", label: "People page", context: "instance" }),
    icon: Users,
  },
  {
    label: "groups",
    href: routes.groups,
    capability: "groups",
    resource: defineUIResource({ id: "groups.page", label: "Groups page", context: "instance" }),
    icon: UsersRound,
  },
  {
    label: "roles",
    href: routes.roles,
    capability: "roles",
    resource: defineUIResource({ id: "roles.page", label: "Roles page", context: "instance" }),
    icon: ShieldCheck,
    group: "peopleAccess",
  },
  {
    label: "accessRules",
    href: routes.accessRules,
    capability: "statements",
    resource: defineUIResource({ id: "access-rules.page", label: "Access rules page", context: "instance" }),
    icon: ShieldCheck,
    group: "peopleAccess",
  },
  {
    label: "aclLog",
    href: routes.aclLogs,
    capability: "aclLogs",
    resource: defineUIResource({ id: "acl-log.page", label: "ACL log page", context: "instance" }),
    icon: ScrollText,
    group: "peopleAccess",
  },
  {
    label: "organizations",
    href: routes.organizations,
    capability: "organizations",
    resource: defineUIResource({ id: "organizations.page", label: "Organizations page", context: "instance" }),
    icon: Building2,
    group: "system",
  },
  {
    label: "configuration",
    href: routes.configuration,
    capability: "configuration",
    resource: defineUIResource({ id: "configuration.page", label: "Configuration page", context: "instance" }),
    icon: SlidersHorizontal,
    group: "system",
  },
  {
    label: "auditHistory",
    href: routes.userAuditLogs,
    capability: "audit",
    resource: defineUIResource({ id: "audit-history.page", label: "Audit history page", context: "instance" }),
    icon: History,
    group: "system",
  },
] as const;

/** Pages about the selected Organization. */
const organizationDestinations = [
  {
    label: "tickets",
    href: routes.tickets,
    capability: "tickets",
    resource: defineUIResource({ id: "tickets.page", label: "Tickets page", context: "organization" }),
    icon: ClipboardList,
  },
  {
    label: "ticketTypes",
    href: routes.ticketTypes,
    capability: "ticketTypes",
    resource: defineUIResource({ id: "ticket-types.page", label: "Ticket types page", context: "organization" }),
    icon: Layers,
    group: "ticketManagement",
  },
  {
    label: "ticketFields",
    href: routes.ticketFields,
    capability: "ticketFields",
    resource: defineUIResource({ id: "ticket-fields.page", label: "Ticket fields page", context: "organization" }),
    icon: FileText,
    group: "ticketManagement",
  },
  {
    label: "organizationPeople",
    href: routes.organizationPeople,
    capability: "grants",
    resource: defineUIResource({
      id: "organization-people.page",
      label: "People with access page",
      context: "organization",
    }),
    icon: UserRoundCheck,
    group: "organizationAccess",
  },
  {
    label: "organizationGroups",
    href: routes.organizationGroups,
    capability: "groups",
    resource: defineUIResource({
      id: "organization-groups.page",
      label: "Organization groups page",
      context: "organization",
    }),
    icon: UsersRound,
    group: "organizationAccess",
  },
  {
    label: "organizationRoles",
    href: routes.organizationRoles,
    capability: "roles",
    resource: defineUIResource({
      id: "organization-roles.page",
      label: "Organization roles page",
      context: "organization",
    }),
    icon: ShieldCheck,
    group: "organizationAccess",
  },
  {
    label: "organizationRules",
    href: routes.organizationRules,
    capability: "statements",
    resource: defineUIResource({
      id: "organization-rules.page",
      label: "Organization access rules page",
      context: "organization",
    }),
    icon: ShieldCheck,
    group: "organizationAccess",
  },
] as const;

export const destinations = { instance: instanceDestinations, organization: organizationDestinations };

export const overview = { label: "overview", href: routes.overview, icon: House } as const;
export const settings = { label: "settings", href: routes.settings, icon: Settings } as const;

export function isSettingsRoute(pathname: string) {
  return (
    pathname === settings.href ||
    [...instanceDestinations, ...organizationDestinations].some(
      (item) => "group" in item && matchesRoute(pathname, item.href),
    )
  );
}

export type Destination = (typeof destinations)[keyof typeof destinations][number];
export type SettingsDestination = Extract<Destination, { group: string }>;
