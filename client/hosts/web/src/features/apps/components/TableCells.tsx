"use client";

import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { linkButtonVariants } from "@taskmigo/ui/Button";
import { ChevronRight } from "lucide-react";
import { useLocale } from "next-intl";
import Link from "next/link";
import type { ReactNode } from "react";
import { addressOf, type Navigation } from "../definition.ts";
import { displayText } from "../display-text.ts";
import { Icon, type IconName } from "../icons.ts";
import type { AppRecord } from "../operations.ts";
import { readPath } from "../references.ts";
import type { Template } from "../text.ts";
import { AppearanceBadge } from "./AppearanceBadge.tsx";
import { Avatar } from "./RecordHeading.tsx";
import type { Reference, TableColumn } from "./table-schema.ts";
import type { References } from "./use-references.ts";
import { Value, type ValueFormat } from "./Value.tsx";

type Pages = Readonly<Record<string, string>>;

/** The value of another record, which this one names by its id. */
export function ReferencedValue({
  spec,
  reference,
  record,
  references,
  surface,
}: {
  spec: ValueFormat;
  reference: Reference;
  record: AppRecord;
  references: References;
  surface?: "card";
}) {
  const other = references.get(spec.field)?.get(String(readPath(record, spec.field)));
  if (other) {
    return <Value record={other} spec={{ ...spec, field: reference.label }} {...(surface && { surface })} />;
  }

  return spec.format === "appearance" ? (
    <AppearanceBadge name={reference.missing} {...(surface && { surface })} />
  ) : (
    reference.missing
  );
}

/** One value of a row, with the link, icon or initials that its column asks for. */
export function Cell({
  column,
  row,
  references,
  pages,
}: {
  column: TableColumn;
  row: AppRecord;
  references: References;
  pages: Pages;
}) {
  const locale = useLocale();
  const { link, avatar, leadingIcon, reference, wide } = column;

  const value = reference ? (
    <ReferencedValue spec={column} reference={reference} record={row} references={references} />
  ) : (
    <Value record={row} spec={column} />
  );

  const content = link ? (
    <Link
      href={addressOf(link, pages, { row })}
      className={
        wide
          ? "inline-flex min-h-11 max-w-full items-center gap-3 hover:text-primary hover:underline"
          : "min-w-0 truncate rounded-sm hover:underline focus-visible:underline"
      }
    >
      {leadingIcon && <Icon name={leadingIcon} className="size-4 shrink-0 text-muted-foreground" />}
      {value}
    </Link>
  ) : (
    value
  );

  return avatar ? (
    <span className="flex items-center gap-3 font-medium">
      <Avatar name={displayText(readPath(row, column.field), locale) ?? "?"} />
      {content}
    </span>
  ) : (
    content
  );
}

/** Opens the page about a row from its end. */
export function OpenRow({
  open,
  row,
  pages,
}: {
  open: { label: Template; navigate: Navigation };
  row: AppRecord;
  pages: Pages;
}) {
  return (
    <Link
      href={addressOf(open.navigate, pages, { row })}
      aria-label={open.label(row)}
      className={linkButtonVariants("ghost", undefined, "md", true)}
    >
      <ChevronRight />
    </Link>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  failure,
  children,
}: {
  icon: IconName | undefined;
  title: string;
  description: string;
  /** Why the last attempt to show rows again did not work. */
  failure?: { title: string; description: string } | undefined;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-lg border p-8 text-center">
      {icon && <Icon name={icon} className="size-9 text-muted-foreground" />}
      <h2 className="font-semibold">{title}</h2>
      <p className="max-w-sm text-sm text-muted-foreground">{description}</p>
      {failure && (
        <Alert variant="destructive">
          <AlertTitle>{failure.title}</AlertTitle>
          <AlertDescription>{failure.description}</AlertDescription>
        </Alert>
      )}
      <div className="flex gap-2">{children}</div>
    </div>
  );
}
