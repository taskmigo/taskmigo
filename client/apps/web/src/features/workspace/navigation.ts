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

import { routes } from "@/routes";

export const destinations = [
  { title: "Work items", href: routes.workItems, endpoint: "tickets?pageSize=1", icon: ClipboardList },
  { title: "People", href: routes.people, endpoint: "users?pageSize=1", icon: Users },
  { title: "Groups", href: routes.groups, endpoint: "groups?pageSize=1", icon: UsersRound },
  {
    title: "Work item types",
    href: routes.workTypes,
    endpoint: "ticket-types",
    icon: Layers,
    group: "Work management",
  },
  {
    title: "Work item fields",
    href: routes.workFields,
    endpoint: "ticket-fields",
    icon: FileText,
    group: "Work management",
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
