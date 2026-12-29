"use client";

import type { z } from "zod";
import type { userListEnvelope } from "@taskmigo/protocol";
import { Badge } from "@taskmigo/ui/Badge";
import { Checkbox } from "@taskmigo/ui/Checkbox";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { knownMessage } from "#/internal/shared/known-message.ts";
import { personPath } from "#/routes.ts";

export type Person = z.infer<typeof userListEnvelope>["data"][number];

function initials(person: Person) {
  const source = person.displayName?.trim() || person.username || "?";
  const parts = source.split(/\s+/);

  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "")).toUpperCase();
}

export function PersonAvatar({ person, className }: { person: Person; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary ${className ?? "size-8 text-xs"}`}
    >
      {initials(person)}
    </span>
  );
}

function statusVariant(status: string | null | undefined) {
  if (status === "RETAINED") {
    return "destructive" as const;
  }

  return status === "ACTIVE" ? ("secondary" as const) : ("outline" as const);
}

export function StatusBadge({ status }: { status: string | null | undefined }) {
  const t = useTranslations("people.status");

  return (
    <Badge
      variant={statusVariant(status)}
      className={`rounded-md ${status === "ACTIVE" ? "bg-x-success/10 text-x-success" : ""}`}
    >
      {status ? knownMessage(t, status) : "—"}
    </Badge>
  );
}

/** Opens the person's details; the row checkbox stays a separate control, so selecting never navigates. */
export function PersonLink({ person, children }: { person: Person; children: ReactNode }) {
  if (!person.id) {
    return children;
  }

  return (
    <Link href={personPath(person.id)} className="min-w-0 truncate rounded-sm hover:underline focus-visible:underline">
      {children}
    </Link>
  );
}

export interface RowSelection {
  selected: ReadonlySet<string>;
  /** Ids that may be selected; the signed-in and retained People are locked. */
  selectable: ReadonlySet<string>;
  disabled: boolean;
  onToggle: (id: string, checked: boolean) => void;
}

export function RowCheckbox({ person, selection }: { person: Person; selection: RowSelection }) {
  const t = useTranslations("people.list");
  const { id, displayName } = person;
  const locked = !id || !selection.selectable.has(id);

  return (
    <Checkbox
      aria-label={t("select", { name: displayName ?? t("person") })}
      checked={!locked && selection.selected.has(id)}
      disabled={locked || selection.disabled}
      onCheckedChange={(next) => {
        if (!locked) {
          selection.onToggle(id, next);
        }
      }}
    />
  );
}

/** One person on narrow screens, in place of the table row. */
export function PersonCard({
  person,
  selection,
  showEmail,
  showStatus,
}: {
  person: Person;
  /** Absent when rows cannot be selected. */
  selection: RowSelection | undefined;
  showEmail: boolean;
  showStatus: boolean;
}) {
  return (
    <div className="flex min-h-16 items-center gap-3 px-4 py-2">
      {selection && <RowCheckbox person={person} selection={selection} />}
      <PersonAvatar person={person} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">
          <PersonLink person={person}>{person.displayName ?? "—"}</PersonLink>
        </p>
        <p className="truncate text-xs text-muted-foreground">
          {showEmail && person.emails?.length ? person.emails.join(", ") : (person.username ?? "—")}
        </p>
      </div>
      {showStatus && <StatusBadge status={person.status} />}
    </div>
  );
}
