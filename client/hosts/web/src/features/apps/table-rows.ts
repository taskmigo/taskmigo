import type { ColumnFiltersState, PaginationState, SortingState } from "@tanstack/react-table";
import { displayText } from "./display-text.ts";
import { readPath } from "./references.ts";
import type { AppRecord } from "./operations.ts";

export interface TableSearch {
  columnFilters: ColumnFiltersState;
  /** An expression. When present it replaces the column filters. */
  globalFilter: string;
  sorting: SortingState;
}

export const emptySearch: TableSearch = { columnFilters: [], globalFilter: "", sorting: [] };

/** How a list operation takes a search: the names of its input fields. */
export interface SearchInput {
  /** One name for all filters, or the name for each column. */
  filters?: string | Readonly<Record<string, string>> | undefined;
  sorts?: string | undefined;
  /** What is sent while nothing is sorted. */
  unsorted?: Readonly<Record<string, unknown>> | undefined;
  expression?: string | undefined;
}

function filterInput(filters: ColumnFiltersState, target: SearchInput["filters"]): object {
  const texts = filters.flatMap(({ id, value }) => {
    const text = typeof value === "string" ? value.trim() : "";

    return text ? [[id, text] as const] : [];
  });

  if (target === undefined || texts.length === 0) {
    return {};
  }

  return typeof target === "string"
    ? { [target]: Object.fromEntries(texts) }
    : Object.fromEntries(texts.map(([id, text]) => [target[id] ?? id, text]));
}

/** Builds the input of a list operation from what the user searches for. An expression replaces the filters. */
export function searchInput({ columnFilters, globalFilter, sorting }: TableSearch, names: SearchInput) {
  const expression = globalFilter.trim();

  return {
    ...(names.expression !== undefined && expression
      ? { [names.expression]: expression }
      : filterInput(columnFilters, names.filters)),
    ...(names.sorts !== undefined && sorting.length > 0
      ? { [names.sorts]: sorting.map(({ id, desc }) => ({ field: id, direction: desc ? "desc" : "asc" })) }
      : names.unsorted),
  };
}

/** Filters, sorts and pages rows that the server returned all at once. */
export function localRows(
  rows: readonly AppRecord[],
  { columnFilters, sorting }: Pick<TableSearch, "columnFilters" | "sorting">,
  {
    exact,
    pagination,
    tieBreaker,
    locale,
  }: {
    /** Columns whose filter must equal the value, such as a status. The others look for a part of the text. */
    exact: ReadonlySet<string>;
    pagination?: PaginationState | undefined;
    /** The column that orders rows which are otherwise equal. */
    tieBreaker?: string | undefined;
    locale: string;
  },
) {
  const collator = new Intl.Collator(locale);
  const textOf = (row: AppRecord, field: string) => displayText(readPath(row, field), locale) ?? "";
  const order = tieBreaker === undefined ? sorting : [...sorting, { id: tieBreaker, desc: false }];

  const matching = rows.filter((row) =>
    columnFilters.every(({ id, value }) => {
      const wanted = String(value ?? "");
      const actual = textOf(row, id);

      return exact.has(id)
        ? actual === wanted
        : actual.toLocaleLowerCase(locale).includes(wanted.toLocaleLowerCase(locale));
    }),
  );

  const ordered = matching.toSorted((left, right) => {
    for (const { id, desc } of order) {
      const difference = collator.compare(textOf(left, id), textOf(right, id));
      if (difference !== 0) {
        return desc ? -difference : difference;
      }
    }

    return 0;
  });

  const start = pagination ? pagination.pageIndex * pagination.pageSize : 0;

  return { total: ordered.length, page: ordered.slice(start, pagination && start + pagination.pageSize) };
}
