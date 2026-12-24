"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createColumnHelper, type PaginationState } from "@tanstack/react-table";
import type { LanguageContext } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { Button } from "@taskmigo/ui/Button";
import { Checkbox } from "@taskmigo/ui/Checkbox";
import { DataTable, type DataTableFeatures, type DataTableSearch } from "@taskmigo/ui/DataTable";
import { useLocale, useTranslations } from "next-intl";
import { Fragment, useMemo, useState, type ReactNode } from "react";
import type { z } from "zod";
import { expressionFilter } from "#/features/shared/list/ExpressionFilterField.tsx";
import { useColumns } from "#/features/shared/list/use-columns.ts";
import { useSchemaSortFields } from "#/features/shared/list/use-sort-fields.ts";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { useMediaQuery } from "#/internal/shared/use-media-query.ts";
import { isMet, type Condition } from "../conditions.ts";
import type { DataSource, Navigation } from "../definition.ts";
import { displayText } from "../display-text.ts";
import type { IconName } from "../icons.ts";
import { readRows, type AppRecord } from "../operations.ts";
import { isEmpty, readPath } from "../references.ts";
import { emptySearch, localRows, searchInput, type TableSearch } from "../table-rows.ts";
import type { Template } from "../text.ts";
import { Avatar } from "./RecordHeading.tsx";
import { useDenied } from "./CollapsibleSection.tsx";
import { useSelection } from "./Selection.tsx";
import type { tableCard, TableColumn, TableSearchOptions, tableSort } from "./table-schema.ts";
import { Cell, EmptyState, OpenRow } from "./TableCells.tsx";
import { useReferences, type References } from "./use-references.ts";
import { Value } from "./Value.tsx";

type Card = z.output<typeof tableCard>;

export interface ResourceTableContent {
  source: DataSource;
  columns: readonly TableColumn[];
  rows?: string | undefined;
  paging: "server" | "local" | "none";
  pageSize: number;
  hideCount: boolean;
  chooseColumns: boolean;
  keepSearch: boolean;
  search?: TableSearchOptions;
  subject?: { one: string; many: string } | undefined;
  emptyText?: string | undefined;
  emptyIcon?: IconName | undefined;
  defaultSort?: z.output<typeof tableSort> | undefined;
  card?: Card | undefined;
  open?: { heading: string; label: Template; navigate: Navigation } | undefined;
  selection?:
    | { label: Template; allLabel: string; groupLabel: string; name: string; except: readonly Condition[] }
    | undefined;
  pages: Readonly<Record<string, string>>;
  /** Names the stored column choice of this user. */
  storageKey: string;
}

const columnHelper = createColumnHelper<DataTableFeatures, AppRecord>();

function idOf(row: AppRecord) {
  const id = row["id"];

  return typeof id === "string" ? id : undefined;
}

function columnFilter({ filter, values, format, color, icon, reference, field }: TableColumn, references: References) {
  if (!filter) {
    return;
  }
  const names = { ...(filter.label !== undefined && { label: filter.label, ariaLabel: filter.label }) };
  if (filter.type === "text") {
    return { ...names, kind: "text" as const, ...(filter.hint !== undefined && { placeholder: filter.hint }) };
  }

  const badge = (record: AppRecord, surface?: "popover") => (
    <Value
      record={record}
      spec={{ field: reference?.label ?? field, format, values, tones: {}, color, icon }}
      {...(surface && { surface })}
    />
  );

  const options = reference
    ? [...(references.get(field) ?? [])].map(([value, record]) => ({
        value,
        label: String(readPath(record, reference.label)),
        ...(format === "appearance" && { node: badge(record), itemNode: badge(record, "popover") }),
      }))
    : Object.entries(values).map(([value, label]) => ({ value, label }));

  return { ...names, kind: "select" as const, anyLabel: filter.any, options };
}

/** The search of the user. When it is kept, it is still there on the next visit, but never the rows. */
function useSearch(key: string, keep: boolean) {
  const client = useQueryClient();
  const queryKey = ["apps", "search", key];
  const kept = keep ? client.getQueryData<TableSearch>(queryKey) : undefined;
  const [search, setSearch] = useState(kept ?? emptySearch);

  const update = (next: TableSearch) => {
    if (keep) {
      client.setQueryDefaults(queryKey, { gcTime: Infinity });
      client.setQueryData(queryKey, next);
    }
    setSearch(next);
  };

  return [search, update] as const;
}

function columnsShownBy(shown: readonly TableColumn["shown"][], columns: readonly TableColumn[]) {
  const kinds = new Set(shown);

  return columns.filter((column) => kinds.has(column.shown)).map(({ field }) => field);
}

/** The columns that the user can hide, and those that are shown now. Narrow screens have their own choice. */
function useVisibleColumns({ columns, storageKey, chooseColumns }: ResourceTableContent) {
  const narrow = useMediaQuery("(width < 48rem)", true);
  const responsive = columns.some(({ shown }) => shown === "wide");
  const hideable = columnsShownBy(["default", "wide", "optional"], columns);
  const defaults = columnsShownBy(responsive && narrow ? ["default"] : ["default", "wide"], columns);
  const suffix = narrow ? ":narrow" : ":wide";
  const chosen = useColumns(storageKey + (responsive ? suffix : ""), hideable, defaults);

  return { hideable, defaults, visible: new Set(chooseColumns ? chosen.visible : defaults), choose: chosen.update };
}

/** Reads one page of rows from the server, or all rows when they are searched here. */
function useRows(content: ResourceTableContent, search: TableSearch, pagination: PaginationState) {
  const { source, paging, rows: path } = content;
  const sdk = useSDK();
  const client = useQueryClient();
  const locale = useLocale();
  const server = paging === "server";

  const { search: names, defaultSort } = content;

  const optionsFor = (applied: TableSearch, page: PaginationState) => {
    const input = {
      ...source.input,
      ...(server && {
        page: page.pageIndex + 1,
        pageSize: page.pageSize,
        ...searchInput(applied, { ...names, expression: names?.expression?.input }),
      }),
    };

    return {
      queryKey: ["apps", source.operation, input],
      gcTime: 0,
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        readRows(sdk, { operation: source.operation, input, path }, signal),
    };
  };

  const query = useQuery({
    ...optionsFor(search, pagination),
    retry: (count, error) => !(error instanceof SdkRequestError) && count < 3,
  });

  /** Asks the server for the first page of a new search, so that a refused search never replaces the applied one. */
  const confirm = async (next: TableSearch) => {
    if (server) {
      await client.query({
        ...optionsFor(next, { ...pagination, pageIndex: 0 }),
        gcTime: 1000,
        staleTime: 0,
        retry: false,
      });
    }
  };

  const exact = new Set(content.columns.filter(({ filter }) => filter?.type === "select").map(({ field }) => field));

  const local =
    query.data && !server
      ? localRows(query.data.rows, search, {
          exact,
          tieBreaker: defaultSort?.column,
          locale,
          ...(paging === "local" && { pagination }),
        })
      : undefined;

  return {
    query,
    confirm,
    // What was read before stays hidden once the server refuses it.
    rows: query.error ? undefined : (local?.page ?? query.data?.rows),
    total: local?.total ?? query.data?.totalItems,
  };
}

/** Lists the rows of an operation, with what the page file asks for: paging, search, columns and selection. */
export function ResourceTable(content: ResourceTableContent) {
  const { columns, paging, search: searchNames, selection, card, open, subject, defaultSort, pages } = content;
  const t = useTranslations("components.table");
  const errorText = useErrorText();
  const { rows: selected, change } = useSelection();
  const locale = useLocale();
  const [search, setSearch] = useSearch(content.storageKey, content.keepSearch);
  const references = useReferences(columns);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: content.pageSize });
  const { query, confirm, rows, total } = useRows(content, search, pagination);
  const denied = query.error instanceof SdkRequestError && query.error.status === 403;

  useDenied(denied);

  const searchable = searchNames !== undefined || (paging !== "server" && columns.some(({ filter }) => filter));
  const { hideable, defaults, visible, choose } = useVisibleColumns(content);
  const columnVisibility = Object.fromEntries(hideable.map((field) => [field, visible.has(field)]));
  const nameOf = (row: AppRecord, field: string) => displayText(readPath(row, field), locale) ?? "—";

  const clearSelection = () => change(() => new Map());

  const selectable = (row: AppRecord) =>
    idOf(row) !== undefined && !(selection?.except ?? []).some((rule) => isMet(rule, row));

  const select = (targets: readonly AppRecord[], checked: boolean) =>
    change((current) => {
      const next = new Map(current);
      for (const row of targets) {
        const id = idOf(row);
        if (id !== undefined && checked) {
          next.set(id, { id, name: nameOf(row, selection?.name ?? "id"), row });
        } else if (id !== undefined) {
          next.delete(id);
        }
      }

      return next;
    });

  const choices = (rows ?? []).filter((row) => selectable(row));
  const allChecked = choices.length > 0 && choices.every((row) => selected.has(idOf(row) ?? ""));

  const rowCheckbox = (row: AppRecord) =>
    selection && (
      <Checkbox
        aria-label={selection.label(row)}
        checked={selected.has(idOf(row) ?? "")}
        disabled={!selectable(row)}
        onCheckedChange={(checked) => select([row], checked)}
      />
    );

  const dataColumns = useMemo(
    () =>
      columnHelper.columns(
        columns.map((column) =>
          columnHelper.accessor((row) => readPath(row, column.field), {
            id: column.field,
            header: column.label,
            enableHiding: column.shown !== "always",
            enableSorting: column.sortable,
            ...(searchable && {
              meta: {
                label: column.label,
                filter: columnFilter(column, references),
                filterOnly: column.shown === "filter",
                ...(column.wide && { cellClassName: "max-w-0 w-full whitespace-normal wrap-anywhere md:w-2/5" }),
              },
            }),
            cell: ({ row }) => <Cell column={column} row={row.original} references={references} pages={pages} />,
          }),
        ),
      ),
    [columns, pages, references, searchable],
  );

  const tableColumns = [
    ...(selection
      ? columnHelper.columns([
          columnHelper.display({
            id: "select",
            header: () => (
              <Checkbox
                aria-label={selection.allLabel}
                checked={allChecked}
                indeterminate={selected.size > 0 && !allChecked}
                disabled={choices.length === 0}
                onCheckedChange={(checked) => select(choices, checked)}
              />
            ),
            cell: ({ row }) => rowCheckbox(row.original),
          }),
        ])
      : []),
    ...dataColumns,
    ...(open
      ? columnHelper.columns([
          columnHelper.display({
            id: "open",
            header: () => <span className="sr-only">{open.heading}</span>,
            enableHiding: false,
            cell: ({ row }) => <OpenRow open={open} row={row.original} pages={pages} />,
          }),
        ])
      : []),
  ];

  const [clearFailed, setClearFailed] = useState(false);

  async function applySearch(patch: DataTableSearch) {
    const next = { ...search, ...patch };
    await confirm(next);
    setSearch(next);
    setClearFailed(false);
    clearSelection();
  }

  const expression = searchNames?.expression;

  const expressionSlot = useMemo(
    () => expression && expressionFilter(expression.language as LanguageContext, expression.placeholder),
    [expression],
  );

  const sortFields = useSchemaSortFields(
    (expression?.language ?? "tickets.list") as LanguageContext,
    expression?.sortFields === true,
  );

  const goTo = (pageIndex: number) => setPagination((previous) => ({ ...previous, pageIndex }));
  const none = query.isSuccess && rows?.length === 0;
  const filtered = search.columnFilters.length > 0 || search.globalFilter.trim() !== "";
  const many = subject?.many ?? t("rows");
  let empty: ReactNode;
  if (none && pagination.pageIndex > 0) {
    empty = (
      <EmptyState icon={content.emptyIcon} title={t("pageTitle")} description={t("pageDescription", { subject: many })}>
        <Button type="button" variant="outline" onClick={() => goTo(pagination.pageIndex - 1)}>
          {t("previous")}
        </Button>
        <Button type="button" variant="outline" onClick={() => goTo(0)}>
          {t("firstPage")}
        </Button>
      </EmptyState>
    );
  } else if (none && filtered) {
    empty = (
      <EmptyState
        icon={content.emptyIcon}
        title={t("noMatchesTitle", { subject: many })}
        description={t("noMatchesDescription", { subject: many })}
        failure={clearFailed ? { title: t("clearFailedTitle"), description: t("clearFailedDescription") } : undefined}
      >
        <Button
          type="button"
          variant="outline"
          disabled={query.isFetching}
          onClick={() => {
            setClearFailed(false);

            applySearch({ columnFilters: [], globalFilter: "" })
              .then(() => goTo(0))
              // The filters stay as they were, and so do the results.
              .catch(() => setClearFailed(true));
          }}
        >
          {t("clearFilters")}
        </Button>
      </EmptyState>
    );
  } else if (none && content.emptyText !== undefined) {
    empty = <p className="rounded-lg border p-6 text-center text-muted-foreground">{content.emptyText}</p>;
  }

  const columnOf = (field: string) => columns.find((column) => column.field === field);

  const cell = (row: AppRecord, column: TableColumn | undefined) =>
    column && <Cell column={column} row={row} references={references} pages={pages} />;

  const renderCard =
    card &&
    (({ original: row }: { original: AppRecord }) => {
      const title = columnOf(card.title);
      const badge = card.badge === undefined ? undefined : columnOf(card.badge);

      const subtitle =
        card.subtitle.find((field) => visible.has(field) && !isEmpty(readPath(row, field))) ??
        card.subtitle.findLast((field) => !isEmpty(readPath(row, field)));

      const details = card.details.filter((field) => visible.has(field));

      return (
        <div className="flex min-h-16 items-center gap-3 px-4 py-2">
          {rowCheckbox(row)}
          {title?.avatar && <Avatar name={nameOf(row, card.title)} />}
          <div className="min-w-0 flex-1">
            <div className={card.wrap ? "min-w-0 text-sm break-words" : "truncate font-medium"}>
              {cell(row, title && { ...title, avatar: false })}
            </div>
            {subtitle !== undefined && (
              <p
                className={
                  card.wrap ? "text-sm break-words text-muted-foreground" : "truncate text-xs text-muted-foreground"
                }
              >
                {nameOf(row, subtitle)}
              </p>
            )}
            {details.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                {details.map((field) => (
                  <Fragment key={field}>{cell(row, columnOf(field))}</Fragment>
                ))}
              </div>
            )}
          </div>
          {badge && visible.has(badge.field) && cell(row, badge)}
          {open && <OpenRow open={open} row={row} pages={pages} />}
        </div>
      );
    });

  return (
    <DataTable
      columns={tableColumns}
      data={rows}
      {...(subject && { subject: { plural: subject.many, singular: subject.one } })}
      hideCount={content.hideCount}
      status={{ loading: query.isPending, error: errorText(query.error), retry: () => void query.refetch() }}
      state={{
        ...(paging !== "none" && { pagination }),
        ...(searchable && { sorting: search.sorting, columnFilters: search.columnFilters }),
        ...(expression && { globalFilter: search.globalFilter }),
        ...(content.chooseColumns && { columnVisibility }),
      }}
      rowCount={total}
      onPaginationChange={(updater) => {
        clearSelection();
        setPagination(updater);
      }}
      {...(searchable && { onSearchChange: applySearch })}
      {...(content.chooseColumns && {
        onColumnVisibilityChange: (updater) => {
          const next = typeof updater === "function" ? updater(columnVisibility) : updater;
          choose(hideable.filter((field) => next[field]));
        },
      })}
      {...(searchable && {
        toolbar: {
          defaultVisible: defaults,
          ...(expressionSlot && { expression: expressionSlot }),
          ...(defaultSort && {
            defaultSort: { id: defaultSort.column, desc: defaultSort.descending, description: defaultSort.description },
          }),
          ...(paging === "none" && { count: rows?.length }),
          ...(expression?.sortFields && {
            sortFields,
          }),
        },
      })}
      empty={empty}
      {...(selection && {
        footerStart: (
          <div className="flex items-center gap-2" role="group" aria-label={selection.groupLabel}>
            <span aria-live="polite">{t("selected", { count: selected.size })}</span>
            {selected.size > 0 && (
              <Button type="button" variant="ghost" size="sm" onClick={clearSelection}>
                {t("clear")}
              </Button>
            )}
          </div>
        ),
      })}
      {...(renderCard && { renderCard })}
    />
  );
}
