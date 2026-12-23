import { appearanceColorStyle, DEFAULT_APPEARANCE_COLOR, isAppearanceColor } from "@taskmigo/ui/AppearanceColor";
import { Badge } from "@taskmigo/ui/Badge";
import { BookOpen, Bug, FileText, Flag, Lightbulb, Shield, SquareCheck, Ticket, Wrench } from "lucide-react";
import { useTranslations } from "next-intl";
import type { TicketType } from "#/features/ticketing/model.ts";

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

export type TicketTypeIcon = keyof typeof icons;
type Appearance = Pick<TicketType, "color" | "icon">;
type LabeledAppearance = Pick<TicketType, "name" | "color" | "icon">;

/** Icon identifiers; the interface names each one in the `ticketTypes.icons` messages. */
export const ticketTypeIcons = Object.keys(icons) as TicketTypeIcon[];
export const defaultTicketTypeAppearance = { color: DEFAULT_APPEARANCE_COLOR, icon: "TICKET" } as const;

export function isTicketTypeIcon(value: string | undefined): value is TicketTypeIcon {
  return typeof value === "string" && Object.hasOwn(icons, value);
}

export function resolveTicketTypeAppearance(type?: Appearance): { color: string; icon: TicketTypeIcon } {
  const color = type?.color;
  const icon = type?.icon;
  if (isAppearanceColor(color) && isTicketTypeIcon(icon)) {
    return { color, icon };
  }

  return defaultTicketTypeAppearance;
}

export function TicketTypeBadge({
  type,
  surface = "background",
}: {
  type: LabeledAppearance | undefined;
  surface?: "background" | "card" | "popover";
}) {
  const t = useTranslations("ticketTypes");
  const appearance = resolveTicketTypeAppearance(type);
  const Icon = icons[appearance.icon].component;
  const name = type?.name ?? t("unknownType");

  return (
    <Badge
      variant="outline"
      className="adaptive-color max-w-full min-w-0 rounded-md"
      title={name}
      style={appearanceColorStyle(appearance.color, surface)}
      data-ticket-type-badge=""
      data-ticket-type-icon={appearance.icon}
    >
      <Icon aria-hidden="true" data-icon="inline-start" />
      <span className="min-w-0 truncate">{name}</span>
    </Badge>
  );
}

/** The bare icon of a Ticket Type, for choosing one. */
export function TicketTypeGlyph({ icon }: { icon: TicketTypeIcon }) {
  const Icon = icons[icon].component;

  return <Icon aria-hidden="true" className="size-4 shrink-0" />;
}

/** Present the resolved Type icon without duplicating the editable appearance preview. */
export function TicketTypeIdentityIcon({ type }: { type: LabeledAppearance }) {
  const appearance = resolveTicketTypeAppearance(type);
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
