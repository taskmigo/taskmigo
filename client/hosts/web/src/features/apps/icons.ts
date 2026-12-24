import {
  Archive,
  ClipboardList,
  FlaskConical,
  Pencil,
  Plus,
  ShieldCheck,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";
import { createElement } from "react";
import { z } from "zod";

const icons = {
  archive: Archive,
  "clipboard-list": ClipboardList,
  flask: FlaskConical,
  pencil: Pencil,
  plus: Plus,
  shield: ShieldCheck,
  "user-plus": UserPlus,
  users: Users,
} satisfies Record<string, LucideIcon>;

/** The icons that a page file can name. */
export const iconName = z.enum(Object.keys(icons) as [keyof typeof icons, ...(keyof typeof icons)[]]);

export type IconName = z.output<typeof iconName>;

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return createElement(icons[name], { className });
}
