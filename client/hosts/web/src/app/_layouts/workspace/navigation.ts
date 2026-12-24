import type { AppLink } from "@taskmigo/protocol";
import {
  ClipboardList,
  FileText,
  History,
  Layers,
  LayoutGrid,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { matchesRoute, routes } from "#/routes.ts";

/** The groups that Settings shows; the sidebar shows the others. */
export const settingsGroups = ["ticketManagement", "peopleAccess", "system"] as const;

/** The icons that an app can name in its manifest. */
const icons: Readonly<Record<string, LucideIcon>> = {
  "clipboard-list": ClipboardList,
  "file-text": FileText,
  history: History,
  layers: Layers,
  "shield-check": ShieldCheck,
  "sliders-horizontal": SlidersHorizontal,
  users: Users,
  "users-round": UsersRound,
};

/** An app may be newer than this host, so an unknown icon still shows something. */
export function linkIcon({ icon }: Pick<AppLink, "icon">) {
  return Object.hasOwn(icons, icon) ? (icons[icon] ?? LayoutGrid) : LayoutGrid;
}

export function isSettingsLink({ group }: Pick<AppLink, "group">) {
  return settingsGroups.some((candidate) => candidate === group);
}

export function isSettingsRoute(pathname: string, links: readonly AppLink[]) {
  return (
    pathname === routes.settings || links.some((link) => isSettingsLink(link) && matchesRoute(pathname, link.path))
  );
}
