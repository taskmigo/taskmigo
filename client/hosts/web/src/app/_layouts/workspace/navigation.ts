import {
  ClipboardList,
  FileText,
  History,
  House,
  Layers,
  ScrollText,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  UsersRound,
} from "lucide-react";

import { matchesRoute, routes } from "#/routes.ts";

export const destinations = [
  { label: "tickets", href: routes.tickets, capability: "tickets", icon: ClipboardList },
  { label: "people", href: routes.people, capability: "users", icon: Users },
  { label: "groups", href: routes.groups, capability: "groups", icon: UsersRound },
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

export const overview = { label: "overview", href: routes.overview, icon: House } as const;
export const settings = { label: "settings", href: routes.settings, icon: Settings } as const;

export function isSettingsRoute(pathname: string) {
  return (
    pathname === settings.href || destinations.some((item) => "group" in item && matchesRoute(pathname, item.href))
  );
}

export type Destination = (typeof destinations)[number];
export type SettingsDestination = Extract<Destination, { group: string }>;
