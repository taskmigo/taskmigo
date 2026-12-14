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

import { routes } from "#/routes.ts";

export const destinations = [
  { title: "Tickets", href: routes.tickets, endpoint: "tickets?pageSize=1", icon: ClipboardList },
  { title: "People", href: routes.people, endpoint: "users?pageSize=1", icon: Users },
  { title: "Groups", href: routes.groups, endpoint: "groups?pageSize=1", icon: UsersRound },
  {
    title: "Ticket types",
    href: routes.ticketTypes,
    endpoint: "ticket-types",
    icon: Layers,
    group: "Ticket management",
  },
  {
    title: "Ticket fields",
    href: routes.ticketFields,
    endpoint: "ticket-fields",
    icon: FileText,
    group: "Ticket management",
  },
  {
    title: "Roles",
    href: routes.roles,
    endpoint: "roles?pageSize=1",
    icon: ShieldCheck,
    group: "People & access",
  },
  {
    title: "Access rules",
    href: routes.accessRules,
    endpoint: "statements?pageSize=1",
    icon: ShieldCheck,
    group: "People & access",
  },
  {
    title: "Configuration",
    href: routes.configuration,
    endpoint: "configuration",
    icon: SlidersHorizontal,
    group: "System",
  },
  {
    title: "Audit history",
    href: routes.userAuditLogs,
    endpoint: "audit/user/logs?pageSize=1",
    icon: History,
    group: "System",
  },
] as const;

export const overview = { title: "Overview", href: routes.overview, icon: House };
export const settings = { title: "Settings", href: routes.settings, icon: Settings };

export type Destination = (typeof destinations)[number];
