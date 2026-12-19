import {
  ClipboardList,
  FileText,
  History,
  House,
  Layers,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  UsersRound,
} from "lucide-react";

import { matchesRoute, routes } from "#/routes.ts";

export const destinations = [
  { title: "Tickets", href: routes.tickets, capability: "tickets", icon: ClipboardList },
  { title: "People", href: routes.people, capability: "users", icon: Users },
  { title: "Groups", href: routes.groups, capability: "groups", icon: UsersRound },
  {
    title: "Ticket types",
    href: routes.ticketTypes,
    capability: "ticketTypes",
    icon: Layers,
    group: "Ticket management",
  },
  {
    title: "Ticket fields",
    href: routes.ticketFields,
    capability: "ticketFields",
    icon: FileText,
    group: "Ticket management",
  },
  {
    title: "Roles",
    href: routes.roles,
    capability: "roles",
    icon: ShieldCheck,
    group: "People & access",
  },
  {
    title: "Access rules",
    href: routes.accessRules,
    capability: "statements",
    icon: ShieldCheck,
    group: "People & access",
  },
  {
    title: "Configuration",
    href: routes.configuration,
    capability: "configuration",
    icon: SlidersHorizontal,
    group: "System",
  },
  {
    title: "Audit history",
    href: routes.userAuditLogs,
    capability: "audit",
    icon: History,
    group: "System",
  },
] as const;

export const overview = { title: "Overview", href: routes.overview, icon: House };
export const settings = { title: "Settings", href: routes.settings, icon: Settings };

export function isSettingsRoute(pathname: string) {
  return (
    pathname === settings.href || destinations.some((item) => "group" in item && matchesRoute(pathname, item.href))
  );
}

export type Destination = (typeof destinations)[number];
