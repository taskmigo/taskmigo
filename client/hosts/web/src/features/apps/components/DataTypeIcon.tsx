import type { FieldDataType } from "@taskmigo/protocol";
import { AlignLeft, Calendar, CalendarClock, Fingerprint, Hash, ListChecks, SquareCheck } from "lucide-react";

const icons = {
  STRING: AlignLeft,
  NUMBER: Hash,
  BOOLEAN: SquareCheck,
  DATE: Calendar,
  DATETIME: CalendarClock,
  UUID: Fingerprint,
  ENUM: ListChecks,
};

/** A decorative tile for a field's data type; the type is always written out next to it. */
export function DataTypeIcon({ dataType, size = "sm" }: { dataType: FieldDataType; size?: "sm" | "lg" }) {
  const Icon = icons[dataType];

  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center border bg-muted/50 text-muted-foreground ${size === "lg" ? "size-12 rounded-lg" : "size-8 rounded-md"}`}
    >
      <Icon className={size === "lg" ? "size-5" : "size-4"} />
    </span>
  );
}
