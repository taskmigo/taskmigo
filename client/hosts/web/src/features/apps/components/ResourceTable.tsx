"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createColumnHelper, type PaginationState } from "@tanstack/react-table";
import type { LanguageContext } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { Button } from "@taskmigo/ui/Button";
import { Checkbox } from "@taskmigo/ui/Checkbox";
import { DataTable, type DataTableFeatures, type DataTableSearch } from "@taskmigo/ui/DataTable";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import type { z } from "zod";
import { expressionFilter } from "#/features/shared/list/ExpressionFilterField.tsx";
import { useColumns } from "#/features/shared/list/use-columns.ts";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { isMet, type Condition } from "../conditions.ts";
import { addressOf, type DataSource } from "../definition.ts";
import { Icon, type IconName } from "../icons.ts";
import { readRows, type AppRecord } from "../operations.ts";
import { isEmpty, readPath } from "../references.ts";
import { emptySearch, localRows, searchInput, type SearchInput, type TableSearch } from "../table-rows.ts";
import type { Template } from "../text.ts";
import { Avatar } from "./RecordHeading.tsx";
import { useDenied } from "./CollapsibleSection.tsx";
import { useSelection } from "./Selection.tsx";
import { StatusBadge } from "./StatusBadge.tsx";
import type { tableCard, TableColumn } from "./table-schema.ts";

export interface ResourceTableContent {
  source: DataSource;
  columns: readonly TableColumn[];
  rows?: string | undefined;
  paging: "server" | "local";
  pageSize: number;
  hideCount: boolean;
  chooseColumns: boolean;
  search?:
    | {
        filters?: string | undefined;
        sorts?: string | undefined;
        expression?: { input: string; language: string; placeholder: string } | undefined;
      }
    | undefined;
  subject?: { one: string; many: string } | undefined;
  emptyText?: string | undefined;
  emptyIcon?: IconName | undefined;
  defaultSort?: { column: string; description: string } | undefined;
  card?: z.output<typeof tableCard> | undefined;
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

function display(value: unknown) {
  if (isEmpty(value)) {
    return "—";
  }

  return Array.isArray(value) ? value.join(", ") : String(value);
}

function Cell({ column, row, pages }: { column: TableColumn; row: AppRecord; pages: ResourceTableContent["pages"] }) {
  const value = readPath(row, column.field);
  if (column.format === "badge") {
    return <StatusBadge value={value} {...column.badge} />;
  }
  if (column.format === "code") {
    return <span className="font-mono text-sm break-all">{display(value)}</span>;
  }
  const text = display(value);

  const content = column.link ? (
    <Link
      href={addressOf(column.link, pages, { row })}
      className="min-w-0 truncate rounded-sm hover:underline focus-visible:underline"
    >
      {text}
    </Link>
  ) : (
    text
  );

  return column.avatar ? (
    <span className="flex items-center gap-3 font-medium">
      <Avatar name={text} />
      {content}
    </span>
  ) : (
    content
  );
}

function EmptyState({
  icon,
  title,
  description,
  children,
}: {
  icon: IconName | undefined;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-lg border p-8 text-center">
      {icon && <Icon name={icon} className="size-9 text-muted-foreground" />}
      <h2 className="font-semibold">{title}</h2>
      <p className="max-w-sm text-sm text-muted-foreground">{description}</p>
      <div className="flex gap-2">{children}</div>
    </div>
  );
}

function columnFilter({ filter }: TableColumn) {
  if (filter?.type === "select") {
    return {
      kind: "select" as const,
      anyLabel: filter.any,
      options: Object.entries(filter.values).map(([value, label]) => ({ value, label })),
    };
  }

  return filter && { kind: "text" as const };
}

/** Reads one page of rows from the server, or all rows when they are searched here. */
function useRows(content: ResourceTableContent, search: TableSearch, pagination: PaginationState) {
  const { source, paging, rows: path } = content;
  const sdk = useSDK();
  const client = useQueryClient();
  const locale = useLocale();
  const server = paging === "server";

  const names: SearchInput = { ...content.search, expression: content.search?.expression?.input };

  const optionsFor = (applied: TableSearch, page: PaginationState) => {
    const input = {
      ...source.input,
      ...(server && { page: page.pageIndex + 1, pageSize: page.pageSize, ...searchInput(applied, names) }),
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

  const sorting =
    search.sorting.length > 0 || !content.defaultSort
      ? search.sorting
      : [{ id: content.defaultSort.column, desc: false }];

  const local =
    query.data && !server
      ? localRows(query.data.rows, { ...search, sorting }, { exact, pagination, locale })
      : undefined;

  return {
    query,
    confirm,
    rows: local?.page ?? query.data?.rows,
    total: local?.total ?? query.data?.totalItems,
  };
}

/** Lists the rows of an operation, with what the page file asks for: paging, search, columns and selection. */
export function ResourceTable(content: ResourceTableContent) {
  const { columns, search: searchNames, selection, card, subject, defaultSort, pages } = content;
  const t = useTranslations("components.table");
  const errorText = useErrorText();
  const { rows: selected, change } = useSelection();
  const [search, setSearch] = useState(emptySearch);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: content.pageSize });
  const { query, confirm, rows, total } = useRows(content, search, pagination);
  const denied = query.error instanceof SdkRequestError && query.error.status === 403;

  useDenied(denied);

  const searchable = searchNames !== undefined || (content.paging === "local" && columns.some(({ filter }) => filter));
  const hideable = columns.filter(({ shown }) => shown === "default" || shown === "optional").map(({ field }) => field);
  const defaults = columns.filter(({ shown }) => shown === "default").map(({ field }) => field);
  const chosen = useColumns(content.storageKey, hideable, defaults);
  const visible = new Set(content.chooseColumns ? chosen.visible : defaults);
  const columnVisibility = Object.fromEntries(hideable.map((field) => [field, visible.has(field)]));

  const clearSelection = () => change(() => new Map());

  const selectable = (row: AppRecord) =>
    idOf(row) !== undefined && !(selection?.except ?? []).some((rule) => isMet(rule, row));

  const select = (targets: readonly AppRecord[], checked: boolean) =>
    change((current) => {
      const next = new Map(current);
      for (const row of targets) {
        const id = idOf(row);
        if (id !== undefined && checked) {
          next.set(id, { id, name: display(readPath(row, selection?.name ?? "id")), row });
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
              meta: { label: column.label, filter: columnFilter(column), filterOnly: column.shown === "filter" },
            }),
            cell: ({ row }) => <Cell column={column} row={row.original} pages={pages} />,
          }),
        ),
      ),
    [columns, pages, searchable],
  );

  const tableColumns = selection
    ? [
        ...columnHelper.columns([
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
        ]),
        ...dataColumns,
      ]
    : dataColumns;

  async function applySearch(patch: DataTableSearch) {
    const next = { ...search, ...patch };
    await confirm(next);
    setSearch(next);
    clearSelection();
  }

  const expression = searchNames?.expression;

  const expressionSlot = useMemo(
    () => expression && expressionFilter(expression.language as LanguageContext, expression.placeholder),
    [expression],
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
      >
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setSearch((previous) => ({ ...previous, columnFilters: [], globalFilter: "" }));
            goTo(0);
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

  const renderCard =
    card &&
    (({ original: row }: { original: AppRecord }) => {
      const title = columnOf(card.title);
      const badge = card.badge === undefined ? undefined : columnOf(card.badge);

      const subtitle =
        card.subtitle.find((field) => visible.has(field) && !isEmpty(readPath(row, field))) ??
        card.subtitle.findLast((field) => !isEmpty(readPath(row, field)));

      return (
        <div className="flex min-h-16 items-center gap-3 px-4 py-2">
          {rowCheckbox(row)}
          {title?.avatar && <Avatar name={display(readPath(row, card.title))} />}
          <div className="min-w-0 flex-1">
            <p className={card.wrap ? "min-w-0 text-sm break-all" : "truncate font-medium"}>
              {title && <Cell column={{ ...title, avatar: false }} row={row} pages={pages} />}
            </p>
            {subtitle !== undefined && (
              <p
                className={
                  card.wrap ? "text-sm break-words text-muted-foreground" : "truncate text-xs text-muted-foreground"
                }
              >
                {display(readPath(row, subtitle))}
              </p>
            )}
          </div>
          {badge && visible.has(badge.field) && <Cell column={badge} row={row} pages={pages} />}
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
        pagination,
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
          chosen.update(hideable.filter((field) => next[field]));
        },
      })}
      {...(searchable && {
        toolbar: {
          defaultVisible: defaults,
          ...(expressionSlot && { expression: expressionSlot }),
          ...(defaultSort && {
            defaultSort: { id: defaultSort.column, desc: false, description: defaultSort.description },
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
