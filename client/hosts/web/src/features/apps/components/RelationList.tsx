"use client";

import { Button } from "@taskmigo/ui/Button";
import { Input } from "@taskmigo/ui/Input";
import { Switch } from "@taskmigo/ui/Switch";
import { Tabs, TabsList, TabsTrigger } from "@taskmigo/ui/Tabs";
import { Plus, Search, Undo2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { Icon, type IconName } from "../icons.ts";
import type { Template } from "../text.ts";

/** Another record that this one is connected to. */
export interface Choice {
  id: string;
  code: string;
  displayName: string;
}

interface Source {
  kind: string;
  id: string;
  displayName: string;
}

/** A connection that only exists through the records in `via`. */
export interface InheritedChoice extends Choice {
  via: readonly Source[];
}

/** Editing state: what was assigned when the page loaded, plus how to change and extend the current selection. */
export interface RelationEdit {
  original: readonly Choice[];
  addLabel: string;
  onChange: (next: Choice[]) => void;
  onAdd: () => void;
}

/** One kind of connected records, such as the Roles of a User. */
export interface Relation {
  name: string;
  label: string;
  icon: IconName;
  assigned: readonly Choice[];
  inherited: readonly InheritedChoice[];
  edit?: RelationEdit | undefined;
}

/** Entries removed from, and added to, what was assigned when editing began. */
export function changeCounts(side: Relation) {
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
  | { key: string; relation: Relation; item: Choice; state: "assigned" | "removed" }
  | {
      key: string;
      relation: Relation;
      item: InheritedChoice;
      state: "inherited" | "lost";
      sources: readonly Source[];
    };

function assignedRows(side: Relation): Row[] {
  const current = new Set(side.assigned.map((item) => item.id));
  const original = side.edit?.original ?? side.assigned;
  const known = new Set(original.map((item) => item.id));

  return [
    // A removed assignment stays in place, so the person sees what saving will take away.
    ...original.map((item) => ({
      key: `${side.name}-${item.id}`,
      relation: side,
      item,
      state: current.has(item.id) ? ("assigned" as const) : ("removed" as const),
    })),
    ...side.assigned
      .filter((item) => !known.has(item.id))
      .map((item) => ({ key: `${side.name}-${item.id}`, relation: side, item, state: "assigned" as const })),
  ];
}

function inheritedRows(side: Relation, retained?: ReadonlySet<string>): Row[] {
  return side.inherited.map((item) => {
    const remaining = retained ? item.via.filter((source) => retained.has(source.id)) : item.via;

    return {
      key: `${side.name}-${item.id}`,
      relation: side,
      item,
      state: remaining.length === 0 ? ("lost" as const) : ("inherited" as const),
      sources: remaining.length === 0 ? item.via : remaining,
    };
  });
}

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

function RelationIcon({ icon, state }: { icon: IconName; state: Row["state"] }) {
  const tone = rowTones[state];

  return (
    <span aria-hidden="true" className={`inline-flex size-7 shrink-0 items-center justify-center rounded-md ${tone}`}>
      <Icon name={icon} className="size-3.5" />
    </span>
  );
}

type SourceLabels = Readonly<Record<string, Template>>;

function sourceText({ kind, displayName }: Source, labels: SourceLabels) {
  return labels[kind]?.({ name: displayName }) ?? displayName;
}

/** The first source in full and a count for the rest, so many sources never widen the row. */
function Sources({ sources, labels, struck }: { sources: readonly Source[]; labels: SourceLabels; struck: boolean }) {
  const t = useTranslations("components.relations");
  const [first, ...rest] = sources;

  if (!first) {
    return;
  }

  return (
    <span
      title={sources.map((source) => sourceText(source, labels)).join("\n")}
      className={`flex max-w-[50%] shrink-0 items-center gap-1 text-xs text-muted-foreground ${struck ? "line-through" : ""}`}
    >
      <span className="truncate">{sourceText(first, labels)}</span>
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

const allFilter = "all";

/**
 * Records that another one is connected to, in one searchable list that stays usable with hundreds of entries.
 *
 * Assigned entries come first, then those only inherited, each naming where it comes from. The kind filter, search and
 * the inherited switch narrow one bounded, scrolling list. While editing, removals stay in place struck through in red
 * until undone, and inherited entries that would no longer have any source are struck through too.
 */
export function RelationList({
  label,
  searchLabel,
  relations,
  sourceLabels,
  retained,
}: {
  label: string;
  searchLabel: string;
  relations: readonly Relation[];
  /** Says where an inherited entry comes from, for each kind of source. */
  sourceLabels: SourceLabels;
  /** Ids of the entries that stay assigned; set while editing to preview what would be lost. */
  retained?: ReadonlySet<string> | undefined;
}) {
  const t = useTranslations("components.relations");
  const switchId = useId();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<string>();
  const [showInherited, setShowInherited] = useState(true);

  const assigned = relations.flatMap((relation) => assignedRows(relation));

  const inherited = relations.flatMap((relation) => inheritedRows(relation, retained));

  const visible = (row: Row) =>
    (filter === undefined || row.relation.name === filter) &&
    row.item.displayName.toLowerCase().includes(query.trim().toLowerCase());

  const shownAssigned = assigned.filter((row) => visible(row));

  const shownInherited = showInherited ? inherited.filter((row) => visible(row)) : [];

  const count = (name?: string) =>
    [...assigned, ...inherited].filter((row) => name === undefined || row.relation.name === name).length;

  const filters = [
    { value: allFilter, label: t("all"), count: count() },
    ...relations.map((relation) => ({
      value: `only-${relation.name}`,
      label: relation.label,
      count: count(relation.name),
    })),
  ];

  const renderRow = (row: Row) => {
    const struck = row.state === "removed" || row.state === "lost";
    const { edit } = row.relation;

    return (
      <li key={row.key} className="flex items-center gap-3 py-2" data-state={row.state} data-kind={row.relation.name}>
        <RelationIcon icon={row.relation.icon} state={row.state} />
        <span
          title={row.item.displayName}
          className={`line-clamp-2 min-w-0 flex-1 text-sm break-words ${labelTones[row.state]}`}
        >
          {row.item.displayName}
        </span>
        {(row.state === "inherited" || row.state === "lost") && "sources" in row && (
          <Sources sources={row.sources} labels={sourceLabels} struck={struck} />
        )}
        {edit && row.state === "removed" && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => edit.onChange([...row.relation.assigned, row.item])}
          >
            <Undo2 />
            {t("undo")}
          </Button>
        )}
        {edit && row.state === "assigned" && (
          <button
            type="button"
            className="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground pointer-coarse:size-11"
            aria-label={t("remove", { name: row.item.displayName })}
            onClick={() => edit.onChange(row.relation.assigned.filter((other) => other.id !== row.item.id))}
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
            placeholder={searchLabel}
            aria-label={searchLabel}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        {relations.map(
          ({ name, edit }) =>
            edit && (
              <Button key={name} type="button" variant="outline" onClick={edit.onAdd} data-kind={name}>
                <Plus />
                {edit.addLabel}
              </Button>
            ),
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <Tabs
          value={filter === undefined ? allFilter : `only-${filter}`}
          onValueChange={(next) => setFilter(next === allFilter ? undefined : String(next).slice("only-".length))}
        >
          <TabsList appearance="segmented" aria-label={label}>
            {filters.map(({ value, label: name, count: total }) => (
              <TabsTrigger
                key={value}
                value={value}
                className="group"
                aria-label={t("filterCount", { label: name, count: total })}
              >
                {name}
                <span className="ml-2 inline-flex min-w-5 items-center justify-center rounded-full bg-muted-foreground/15 px-1.5 text-xs font-medium text-muted-foreground tabular-nums group-data-[state=active]:bg-primary/10 group-data-[state=active]:text-primary">
                  {total}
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
