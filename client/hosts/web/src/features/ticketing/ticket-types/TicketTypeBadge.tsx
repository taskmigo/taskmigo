import { appearanceColorStyle, DEFAULT_APPEARANCE_COLOR, isAppearanceColor } from "@taskmigo/ui/AppearanceColor";
import { Badge } from "@taskmigo/ui/Badge";
import { BookOpen, Bug, FileText, Flag, Lightbulb, Shield, SquareCheck, Ticket, Wrench } from "lucide-react";
import type { TicketType } from "#/features/ticketing/model.ts";

const icons = {
  TICKET: { label: "Ticket", component: Ticket },
  BUG: { label: "Bug", component: Bug },
  CHECK_SQUARE: { label: "Check square", component: SquareCheck },
  BOOK_OPEN: { label: "Book", component: BookOpen },
  FILE_TEXT: { label: "Document", component: FileText },
  FLAG: { label: "Flag", component: Flag },
  LIGHTBULB: { label: "Lightbulb", component: Lightbulb },
  WRENCH: { label: "Wrench", component: Wrench },
  SHIELD: { label: "Shield", component: Shield },
};

export type TicketTypeIcon = keyof typeof icons;
type Appearance = Pick<TicketType, "color" | "icon">;
type LabeledAppearance = Pick<TicketType, "name" | "color" | "icon">;

export const ticketTypeIconOptions = Object.entries(icons).map(([value, { label }]) => ({ value, label }));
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
  const appearance = resolveTicketTypeAppearance(type);
  const Icon = icons[appearance.icon].component;

  return (
    <Badge
      variant="outline"
      className="adaptive-color max-w-full min-w-0 rounded-md"
      title={type?.name ?? "Unknown type"}
      style={appearanceColorStyle(appearance.color, surface)}
      data-ticket-type-badge=""
      data-ticket-type-icon={appearance.icon}
    >
      <Icon aria-hidden="true" data-icon="inline-start" />
      <span className="min-w-0 truncate">{type?.name ?? "Unknown type"}</span>
    </Badge>
  );
}

/** Present the resolved Type icon without duplicating the editable appearance preview. */
export function TicketTypeIdentityIcon({ type }: { type: LabeledAppearance }) {
  const appearance = resolveTicketTypeAppearance(type);
  const Icon = icons[appearance.icon].component;

  return (
    <span
      className="adaptive-color inline-flex size-11 shrink-0 items-center justify-center rounded-lg border"
      style={appearanceColorStyle(appearance.color, "background")}
    >
      <Icon className="size-5" aria-hidden="true" />
    </span>
  );
}
