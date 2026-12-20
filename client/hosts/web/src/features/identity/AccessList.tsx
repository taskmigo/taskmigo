"use client";

import type { AccessInherited, AccessReference } from "@taskmigo/protocol";
import { Button } from "@taskmigo/ui/Button";
import { Input } from "@taskmigo/ui/Input";
import { Switch } from "@taskmigo/ui/Switch";
import { Tabs, TabsList, TabsTrigger } from "@taskmigo/ui/Tabs";
import { Plus, Search, ShieldCheck, Undo2, Users, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";

export type AccessKind = "group" | "role";
type Source = AccessInherited["via"][number];
type Filter = "all" | AccessKind;

/** Editing state: what was assigned when the page loaded, plus how to change and extend the current selection. */
export interface AccessEdit {
  original: readonly AccessReference[];
  addLabel: string;
  onChange: (next: AccessReference[]) => void;
  onAdd: () => void;
}

export interface AccessSide {
  assigned: readonly AccessReference[];
  inherited: readonly AccessInherited[];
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
  | { key: string; kind: AccessKind; item: AccessReference; state: "assigned" | "removed" }
  | { key: string; kind: AccessKind; item: AccessInherited; state: "inherited" | "lost"; sources: readonly Source[] };

function assignedRows(kind: AccessKind, side: AccessSide): Row[] {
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

function inheritedRows(kind: AccessKind, side: AccessSide, retained?: ReadonlySet<string>): Row[] {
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

const filterLabels = { all: "filterAll", group: "groups", role: "roles" } as const;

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
  const Icon = kind === "group" ? Users : ShieldCheck;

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
function Sources({ sources, struck }: { sources: readonly Source[]; struck: boolean }) {
  const t = useTranslations("people.detail");
  const [first, ...rest] = sources;

  if (!first) {
    return;
  }

  return (
    <span
      title={sources.map((source) => sourceText(source, t)).join("\n")}
      className={`flex max-w-[50%] shrink-0 items-center gap-1 text-xs text-muted-foreground ${struck ? "line-through" : ""}`}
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
 * A person's Groups and Roles in one searchable list that stays usable with hundreds of entries.
 *
 * Assigned entries come first, then those only inherited, each naming where it comes from. The kind filter, search and
 * the inherited switch narrow one bounded, scrolling list. While editing, removals stay in place struck through in red
 * until undone, and inherited entries that would no longer have any source are struck through too.
 */
export function AccessList({
  groups,
  roles,
  retained,
}: {
  groups: AccessSide;
  roles: AccessSide;
  /** Ids of the Groups and Roles that stay assigned; set while editing to preview what would be lost. */
  retained?: ReadonlySet<string> | undefined;
}) {
  const t = useTranslations("people.detail");
  const create = useTranslations("people.create");
  const editText = useTranslations("people.edit");
  const switchId = useId();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [showInherited, setShowInherited] = useState(true);

  const assigned = [...assignedRows("group", groups), ...assignedRows("role", roles)];

  const inherited = [...inheritedRows("group", groups, retained), ...inheritedRows("role", roles, retained)];

  const visible = (row: Row) =>
    (filter === "all" || row.kind === filter) &&
    row.item.displayName.toLowerCase().includes(query.trim().toLowerCase());

  const shownAssigned = assigned.filter((row) => visible(row));

  const shownInherited = showInherited ? inherited.filter((row) => visible(row)) : [];

  const count = (kind: Filter) =>
    [...assigned, ...inherited].filter((row) => kind === "all" || row.kind === kind).length;

  const edits = [
    { side: groups, kind: "group" as const },
    { side: roles, kind: "role" as const },
  ].flatMap(({ side, kind }) => (side.edit ? [{ edit: side.edit, kind, assigned: side.assigned }] : []));

  const renderRow = (row: Row) => {
    const struck = row.state === "removed" || row.state === "lost";
    const owner = edits.find((entry) => entry.kind === row.kind);

    return (
      <li key={row.key} className="flex items-center gap-3 py-2" data-state={row.state} data-kind={row.kind}>
        <KindIcon kind={row.kind} state={row.state} />
        <span
          title={row.item.displayName}
          className={`line-clamp-2 min-w-0 flex-1 text-sm break-words ${labelTones[row.state]}`}
        >
          {row.item.displayName}
        </span>
        {(row.state === "inherited" || row.state === "lost") && "sources" in row && (
          <Sources sources={row.sources} struck={struck} />
        )}
        {owner && row.state === "removed" && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => owner.edit.onChange([...owner.assigned, row.item])}
          >
            <Undo2 />
            {editText("undo")}
          </Button>
        )}
        {owner && row.state === "assigned" && (
          <button
            type="button"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground pointer-coarse:size-11"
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
            placeholder={t("searchAccess")}
            aria-label={t("searchAccess")}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        {edits.map(({ edit, kind }) => (
          <Button key={kind} type="button" variant="outline" onClick={edit.onAdd} data-kind={kind}>
            <Plus />
            {edit.addLabel}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <Tabs value={filter} onValueChange={(next) => setFilter(next as Filter)}>
          <TabsList appearance="segmented" aria-label={t("access")}>
            {(["all", "group", "role"] as const).map((value) => (
              <TabsTrigger
                key={value}
                value={value}
                className="group"
                aria-label={t("filterCount", { label: t(filterLabels[value]), count: count(value) })}
              >
                {t(filterLabels[value])}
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
