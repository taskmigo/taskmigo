"use client";

import type { AccessInherited, AccessReference } from "@taskmigo/protocol";
import { Button } from "@taskmigo/ui/Button";
import { Input } from "@taskmigo/ui/Input";
import { Switch } from "@taskmigo/ui/Switch";
import { Tabs, TabsList, TabsTrigger } from "@taskmigo/ui/Tabs";
import { KeyRound, Plus, Search, ShieldCheck, Undo2, Users, X, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { EffectBadge } from "#/features/shared/access/EffectBadge.tsx";

export type AccessKind = "group" | "role" | "statement";

/** An entry that can be assigned. Only a Statement has a description and an effect to show. */
export interface AccessEntry extends AccessReference {
  description?: string | null | undefined;
  effect?: string | null | undefined;
}

export interface InheritedEntry extends AccessEntry {
  via: AccessInherited["via"];
}

type Source = AccessInherited["via"][number];
type Filter = "all" | AccessKind;

/** Editing state: what was assigned when the page loaded, plus how to change and extend the current selection. */
export interface AccessEdit {
  original: readonly AccessEntry[];
  addLabel: string;
  onChange: (next: AccessEntry[]) => void;
  onAdd: () => void;
}

export interface AccessSide {
  kind: AccessKind;
  /** Replaces the plain name of the kind on the filter, such as "Child groups". */
  label?: string | undefined;
  assigned: readonly AccessEntry[];
  inherited: readonly InheritedEntry[];
  edit?: AccessEdit | undefined;
}

/** Entries removed from, and added to, what was assigned when editing began. */
export function changeCounts(side: AccessSide) {
  if (!side.edit) {
    return { removed: 0, added: 0 };
  }

  const current = new Set(side.assigned.map((item) => item.id));
  const original = new Set(side.edit.original.map((item) => item.id));

  return {
    removed: side.edit.original.filter((item) => !current.has(item.id)).length,
    added: side.assigned.filter((item) => !original.has(item.id)).length,
  };
}

type Row =
  | { key: string; kind: AccessKind; item: AccessEntry; state: "assigned" | "removed" }
  | { key: string; kind: AccessKind; item: InheritedEntry; state: "inherited" | "lost"; sources: readonly Source[] };

function assignedRows(side: AccessSide): Row[] {
  const { kind } = side;
  const current = new Set(side.assigned.map((item) => item.id));
  const original = side.edit?.original ?? side.assigned;
  const known = new Set(original.map((item) => item.id));

  return [
    // A removed assignment stays in place, so the person sees what saving will take away.
    ...original.map((item) => ({
      key: `${kind}-${item.id}`,
      kind,
      item,
      state: current.has(item.id) ? ("assigned" as const) : ("removed" as const),
    })),
    ...side.assigned
      .filter((item) => !known.has(item.id))
      .map((item) => ({ key: `${kind}-${item.id}`, kind, item, state: "assigned" as const })),
  ];
}

function inheritedRows(side: AccessSide, retained?: ReadonlySet<string>): Row[] {
  const { kind } = side;

  return side.inherited.map((item) => {
    const remaining = retained ? item.via.filter((source) => retained.has(source.id)) : item.via;

    return {
      key: `${kind}-${item.id}`,
      kind,
      item,
      state: remaining.length === 0 ? ("lost" as const) : ("inherited" as const),
      sources: remaining.length === 0 ? item.via : remaining,
    };
  });
}

const filterLabels = { group: "groups", role: "roles", statement: "statements" } as const;

const kindIcons: Record<AccessKind, LucideIcon> = { group: Users, role: ShieldCheck, statement: KeyRound };

const rowTones: Record<Row["state"], string> = {
  assigned: "bg-primary/10 text-primary",
  inherited: "bg-muted text-muted-foreground",
  removed: "bg-destructive/10 text-destructive",
  lost: "bg-destructive/10 text-destructive",
};

const labelTones: Record<Row["state"], string> = {
  assigned: "font-medium",
  inherited: "text-muted-foreground",
  removed: "text-destructive line-through",
  lost: "text-destructive line-through",
};

function KindIcon({ kind, state }: { kind: AccessKind; state: Row["state"] }) {
  const Icon = kindIcons[kind];
  const tone = rowTones[state];

  return (
    <span aria-hidden="true" className={`inline-flex size-7 shrink-0 items-center justify-center rounded-md ${tone}`}>
      <Icon className="size-3.5" />
    </span>
  );
}

function sourceText(source: Source, t: ReturnType<typeof useTranslations<"people.detail">>) {
  const name = source.displayName;

  return source.kind === "GROUP" ? t("viaGroup", { name }) : t("viaRole", { name });
}

/** The first source in full and a count for the rest, so many sources never widen the row. */
function Sources({
  sources,
  struck,
  className = "max-w-[50%]",
}: {
  sources: readonly Source[];
  struck: boolean;
  className?: string | undefined;
}) {
  const t = useTranslations("people.detail");
  const [first, ...rest] = sources;

  if (!first) {
    return;
  }

  return (
    <span
      title={sources.map((source) => sourceText(source, t)).join("\n")}
      className={`flex ${className} shrink-0 items-center gap-1 text-xs text-muted-foreground ${struck ? "line-through" : ""}`}
    >
      <span className="truncate">{sourceText(first, t)}</span>
      {rest.length > 0 && (
        <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 font-medium">
          {t("moreSources", { count: rest.length })}
        </span>
      )}
    </span>
  );
}

function SectionHeader({ children }: { children: string }) {
  return (
    <li
      role="presentation"
      className="sticky top-0 z-10 -mx-3 border-b bg-muted/80 px-3 py-1.5 text-xs font-medium tracking-wide text-muted-foreground uppercase backdrop-blur"
    >
      {children}
    </li>
  );
}

/**
 * The Groups, Roles or Statements of a person, Group or Role in one searchable list that stays usable with hundreds
 * of entries.
 *
 * Assigned entries come first, then those only inherited, each naming where it comes from. The kind filter, search and
 * the inherited switch narrow one bounded, scrolling list. While editing, removals stay in place struck through in red
 * until undone, and inherited entries that would no longer have any source are struck through too.
 */
export function AccessList({
  sides,
  retained,
  searchLabel,
  disabled = false,
}: {
  sides: readonly AccessSide[];
  /** Ids of the Groups and Roles that stay assigned; set while editing to preview what would be lost. */
  retained?: ReadonlySet<string> | undefined;
  /** Replaces the default copy, which speaks of Groups and Roles. */
  searchLabel?: string | undefined;
  /** Locks what is assigned while it is saved; searching and filtering still work. */
  disabled?: boolean;
}) {
  const t = useTranslations("people.detail");
  const create = useTranslations("people.create");
  const editText = useTranslations("people.edit");
  const switchId = useId();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [showInherited, setShowInherited] = useState(true);

  const search = searchLabel ?? t("searchAccess");
  const term = query.trim().toLowerCase();
  const assigned = sides.flatMap((side) => assignedRows(side));
  const inherited = sides.flatMap((side) => inheritedRows(side, retained));

  const filters = [
    { value: "all" as const, label: t("filterAll") },
    ...sides.map(({ kind, label }) => ({ value: kind, label: label ?? t(filterLabels[kind]) })),
  ];

  const visible = ({ kind, item }: Row) =>
    (filter === "all" || kind === filter) &&
    [item.displayName, item.description].some((text) => text?.toLowerCase().includes(term));

  const shownAssigned = assigned.filter((row) => visible(row));

  const shownInherited = showInherited ? inherited.filter((row) => visible(row)) : [];

  const count = (kind: Filter) =>
    [...assigned, ...inherited].filter((row) => kind === "all" || row.kind === kind).length;

  const edits = sides.flatMap(({ edit, kind, assigned }) => (edit ? [{ edit, kind, assigned }] : []));

  const renderRow = (row: Row) => {
    const struck = row.state === "removed" || row.state === "lost";
    const owner = edits.find((entry) => entry.kind === row.kind);

    return (
      <li key={row.key} className="flex items-center gap-3 py-2" data-state={row.state} data-kind={row.kind}>
        <KindIcon kind={row.kind} state={row.state} />
        {/* A Statement has more to show, so on a phone its effect and sources go below its code and description. */}
        <span
          className={
            row.item.effect
              ? "flex min-w-0 flex-1 flex-col items-start gap-1 sm:flex-row sm:items-center sm:gap-3"
              : "contents"
          }
        >
          <span className={row.item.effect ? "max-w-full text-sm sm:min-w-0 sm:flex-1" : "min-w-0 flex-1 text-sm"}>
            <span title={row.item.displayName} className={`line-clamp-2 break-words ${labelTones[row.state]}`}>
              {row.item.displayName}
            </span>
            {row.item.mandatory && row.state === "assigned" && (
              <span className="block text-xs break-words text-muted-foreground">{t("mandatory")}</span>
            )}
            {row.item.description && (
              <span title={row.item.description} className="line-clamp-2 text-xs break-words text-muted-foreground">
                {row.item.description}
              </span>
            )}
          </span>
          <span className={row.item.effect ? "flex max-w-full shrink-0 items-center gap-3" : "contents"}>
            {row.item.effect && <EffectBadge effect={row.item.effect} />}
            {(row.state === "inherited" || row.state === "lost") && "sources" in row && (
              <Sources sources={row.sources} struck={struck} className={row.item.effect ? "max-w-60" : undefined} />
            )}
          </span>
        </span>
        {owner && row.state === "removed" && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled}
            onClick={() => owner.edit.onChange([...owner.assigned, row.item])}
          >
            <Undo2 />
            {editText("undo")}
          </Button>
        )}
        {owner && row.state === "assigned" && !row.item.mandatory && (
          <button
            type="button"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-50 pointer-coarse:size-11"
            disabled={disabled}
            aria-label={create("remove", { name: row.item.displayName })}
            onClick={() => owner.edit.onChange(owner.assigned.filter((other) => other.id !== row.item.id))}
          >
            <X className="size-4" />
          </button>
        )}
      </li>
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 flex-1">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            value={query}
            className="pl-8"
            placeholder={search}
            aria-label={search}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        {edits.map(({ edit, kind }) => (
          <Button key={kind} type="button" variant="outline" disabled={disabled} onClick={edit.onAdd} data-kind={kind}>
            <Plus />
            {edit.addLabel}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <Tabs value={filter} onValueChange={(next) => setFilter(next as Filter)}>
          <TabsList appearance="segmented" aria-label={t("access")}>
            {filters.map(({ value, label }) => (
              <TabsTrigger
                key={value}
                value={value}
                className="group"
                aria-label={t("filterCount", { label, count: count(value) })}
              >
                {label}
                <span className="ml-2 inline-flex min-w-5 items-center justify-center rounded-full bg-muted-foreground/15 px-1.5 text-xs font-medium text-muted-foreground tabular-nums group-data-[state=active]:bg-primary/10 group-data-[state=active]:text-primary">
                  {count(value)}
                </span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        {inherited.length > 0 && (
          <label htmlFor={switchId} className="flex items-center gap-2 text-sm">
            <Switch id={switchId} checked={showInherited} onCheckedChange={setShowInherited} />
            {t("showInherited")}
          </label>
        )}
      </div>
      {shownAssigned.length + shownInherited.length === 0 ? (
        <p className="rounded-lg border border-dashed px-3 py-6 text-center text-sm text-muted-foreground">
          {assigned.length + inherited.length === 0 ? t("none") : t("noMatches")}
        </p>
      ) : (
        <ul className="max-h-[28rem] overflow-y-auto rounded-lg border px-3">
          {shownAssigned.length > 0 && (
            <SectionHeader>{t("assignedCount", { count: shownAssigned.length })}</SectionHeader>
          )}
          {shownAssigned.map((row) => renderRow(row))}
          {shownInherited.length > 0 && (
            <SectionHeader>{t("inheritedCount", { count: shownInherited.length })}</SectionHeader>
          )}
          {shownInherited.map((row) => renderRow(row))}
        </ul>
      )}
    </div>
  );
}
