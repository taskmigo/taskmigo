import { Badge } from "@taskmigo/ui/Badge";
import { z } from "zod";

const tone = z.enum(["success", "destructive", "neutral", "outline"]);

/** How a value looks as a badge: its text and color for each value. A value without a text is shown as it is. */
export const badgeStyle = z.strictObject({
  values: z.record(z.string(), z.string()).default({}),
  tones: z.record(z.string(), tone).default({}),
});

export type BadgeStyle = z.output<typeof badgeStyle>;

const variants = {
  success: "secondary",
  neutral: "secondary",
  destructive: "destructive",
  outline: "outline",
} as const;

export function StatusBadge({ value, values, tones }: BadgeStyle & { value: unknown }) {
  const key = typeof value === "string" ? value : "";
  const color = tones[key] ?? tones["default"] ?? "neutral";

  return (
    <Badge
      variant={variants[color]}
      className={`rounded-md ${color === "success" ? "bg-x-success/10 text-x-success" : ""}`}
    >
      {key === "" ? "—" : (values[key] ?? key)}
    </Badge>
  );
}
