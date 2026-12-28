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

import { matchesRoute, routes } from "#/routes.ts";

/** Pages about the Instance, or about all Organizations. */
const instanceDestinations = [
  { label: "people", href: routes.people, capability: "users", icon: Users },
  { label: "groups", href: routes.groups, capability: "groups", icon: UsersRound },
  {
    label: "roles",
    href: routes.roles,
    capability: "roles",
    icon: ShieldCheck,
    group: "peopleAccess",
  },
  {
    label: "accessRules",
    href: routes.accessRules,
    capability: "statements",
    icon: ShieldCheck,
    group: "peopleAccess",
  },
  {
    label: "aclLog",
    href: routes.aclLogs,
    capability: "aclLogs",
    icon: ScrollText,
    group: "peopleAccess",
  },
  {
    label: "organizations",
    href: routes.organizations,
    capability: "organizations",
    icon: Building2,
    group: "system",
  },
  {
    label: "configuration",
    href: routes.configuration,
    capability: "configuration",
    icon: SlidersHorizontal,
    group: "system",
  },
  {
    label: "auditHistory",
    href: routes.userAuditLogs,
    capability: "audit",
    icon: History,
    group: "system",
  },
] as const;

/** Pages about the selected Organization. */
const organizationDestinations = [
  { label: "tickets", href: routes.tickets, capability: "tickets", icon: ClipboardList },
  {
    label: "ticketTypes",
    href: routes.ticketTypes,
    capability: "ticketTypes",
    icon: Layers,
    group: "ticketManagement",
  },
  {
    label: "ticketFields",
    href: routes.ticketFields,
    capability: "ticketFields",
    icon: FileText,
    group: "ticketManagement",
  },
  {
    label: "organizationPeople",
    href: routes.organizationPeople,
    capability: "grants",
    icon: UserRoundCheck,
    group: "organizationAccess",
  },
  {
    label: "organizationGroups",
    href: routes.organizationGroups,
    capability: "groups",
    icon: UsersRound,
    group: "organizationAccess",
  },
  {
    label: "organizationRoles",
    href: routes.organizationRoles,
    capability: "roles",
    icon: ShieldCheck,
    group: "organizationAccess",
  },
  {
    label: "organizationRules",
    href: routes.organizationRules,
    capability: "statements",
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
