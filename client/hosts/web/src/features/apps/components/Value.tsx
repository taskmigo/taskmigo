"use client";

import { Badge } from "@taskmigo/ui/Badge";
import { Check, X } from "lucide-react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { z } from "zod";
import { displayText } from "../display-text.ts";
import type { AppRecord } from "../operations.ts";
import { isEmpty, readPath } from "../references.ts";
import { AppearanceBadge } from "./AppearanceBadge.tsx";
import { badgeStyle, StatusBadge } from "./StatusBadge.tsx";

/** How a value of a record is shown. */
export const valueFormat = {
  field: z.string(),
  format: z
    .enum(["text", "code", "badge", "badges", "yesNo", "list", "date", "dateTime", "appearance"])
    .default("text"),
  /** The text and color of each known value. */
  ...badgeStyle.shape,
  /** Where the record has the color and icon of `appearance`. */
  color: z.string().default("color"),
  icon: z.string().default("icon"),
};

const format = z.strictObject(valueFormat);

export type ValueFormat = z.output<typeof format>;

/** The text of a value, with the words that the page file has for it. */
export function valueText(value: unknown, values: ValueFormat["values"], locale: string) {
  const text = displayText(value, locale);

  return text === undefined ? undefined : (values[text] ?? text);
}

function UniqueList({ items }: { items: readonly string[] }) {
  return (
    <ul className="space-y-1">
      {[...new Set(items)].map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

function Badges({ items }: { items: readonly string[] }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {items.map((item) => (
        <Badge key={item} variant="outline" className="font-mono">
          {item}
        </Badge>
      ))}
    </span>
  );
}

function YesNo({ value }: { value: boolean }) {
  const t = useTranslations("components.values");

  return (
    <span className="flex items-center gap-1.5">
      {value ? (
        <Check aria-hidden="true" className="size-4 text-x-success" />
      ) : (
        <X aria-hidden="true" className="size-4 text-muted-foreground" />
      )}
      {t(value ? "yes" : "no")}
    </span>
  );
}

/** Shows one value of a record. A missing value is a dash, and differs from zero and No. */
export function Value({
  record,
  spec: { field, format: kind, values, tones, color, icon },
  surface,
}: {
  record: AppRecord;
  spec: ValueFormat;
  surface?: "background" | "card" | "popover";
}): ReactNode {
  const locale = useLocale();
  const formatter = useFormatter();
  const value = readPath(record, field);
  if (isEmpty(value)) {
    return "—";
  }
  const text = valueText(value, values, locale) ?? "—";

  switch (kind) {
    case "badge": {
      return <StatusBadge value={value} values={values} tones={tones} />;
    }
    case "code": {
      return <span className="font-mono text-sm break-all">{text}</span>;
    }
    case "date": {
      return formatter.dateTime(new Date(text), { dateStyle: "medium", timeZone: "UTC" });
    }
    case "dateTime": {
      return formatter.dateTime(new Date(text), { dateStyle: "medium", timeStyle: "short" });
    }
    case "appearance": {
      return (
        <AppearanceBadge
          name={text}
          color={readPath(record, color)}
          icon={readPath(record, icon)}
          {...(surface && { surface })}
        />
      );
    }
    case "yesNo": {
      return <YesNo value={value === true} />;
    }
    case "badges":
    case "list": {
      const items = Array.isArray(value) ? value.map((item) => displayText(item, locale) ?? "—") : [text];

      return kind === "list" ? <UniqueList items={items} /> : <Badges items={items} />;
    }
    case "text": {
      return text;
    }
  }
}
