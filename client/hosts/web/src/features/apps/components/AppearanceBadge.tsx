import { appearanceColorStyle, DEFAULT_APPEARANCE_COLOR, isAppearanceColor } from "@taskmigo/ui/AppearanceColor";
import { Badge } from "@taskmigo/ui/Badge";
import { BookOpen, Bug, FileText, Flag, Lightbulb, Shield, SquareCheck, Ticket, Wrench } from "lucide-react";

const icons = {
  TICKET: { component: Ticket },
  BUG: { component: Bug },
  CHECK_SQUARE: { component: SquareCheck },
  BOOK_OPEN: { component: BookOpen },
  FILE_TEXT: { component: FileText },
  FLAG: { component: Flag },
  LIGHTBULB: { component: Lightbulb },
  WRENCH: { component: Wrench },
  SHIELD: { component: Shield },
};

export type AppearanceIcon = keyof typeof icons;

/** The color and icon that a user gave to a record. */
export interface Appearance {
  color?: unknown;
  icon?: unknown;
}

export const appearanceIcons = Object.keys(icons) as AppearanceIcon[];
export const defaultAppearance = { color: DEFAULT_APPEARANCE_COLOR, icon: "TICKET" } as const;

export function isAppearanceIcon(value: unknown): value is AppearanceIcon {
  return typeof value === "string" && Object.hasOwn(icons, value);
}

export function resolveAppearance(value?: Appearance): { color: string; icon: AppearanceIcon } {
  const color = value?.color;
  const icon = value?.icon;
  if (typeof color === "string" && isAppearanceColor(color) && isAppearanceIcon(icon)) {
    return { color, icon };
  }

  return defaultAppearance;
}

/** A name with the color and icon of its record. */
export function AppearanceBadge({
  name,
  color,
  icon,
  surface = "background",
}: Appearance & {
  name: string;
  surface?: "background" | "card" | "popover";
}) {
  const appearance = resolveAppearance({ color, icon });
  const Icon = icons[appearance.icon].component;

  return (
    <Badge
      variant="outline"
      className="adaptive-color max-w-full min-w-0 rounded-md"
      title={name}
      style={appearanceColorStyle(appearance.color, surface)}
      data-appearance-badge=""
      data-appearance-icon={appearance.icon}
    >
      <Icon aria-hidden="true" data-icon="inline-start" />
      <span className="min-w-0 truncate">{name}</span>
    </Badge>
  );
}

/** The bare icon of an appearance, for choosing one. */
export function AppearanceGlyph({ icon }: { icon: AppearanceIcon }) {
  const Icon = icons[icon].component;

  return <Icon aria-hidden="true" className="size-4 shrink-0" />;
}

/** The icon of a record in its color, next to the name of the record. */
export function AppearanceTile(value: Appearance) {
  const appearance = resolveAppearance(value);
  const Icon = icons[appearance.icon].component;

  return (
    <span
      className="adaptive-color inline-flex size-12 shrink-0 items-center justify-center rounded-lg border"
      style={appearanceColorStyle(appearance.color, "background")}
    >
      <Icon className="size-5" aria-hidden="true" />
    </span>
  );
}
