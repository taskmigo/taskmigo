import type { ColumnFiltersState, PaginationState, SortingState } from "@tanstack/react-table";
import { isEmpty, readPath } from "./references.ts";
import type { AppRecord } from "./operations.ts";

export interface TableSearch {
  columnFilters: ColumnFiltersState;
  /** An expression. When present it replaces the column filters. */
  globalFilter: string;
  sorting: SortingState;
}

export const emptySearch: TableSearch = { columnFilters: [], globalFilter: "", sorting: [] };

/** The names of the input fields that a list operation has for each part of a search. */
export interface SearchInput {
  filters?: string | undefined;
  sorts?: string | undefined;
  expression?: string | undefined;
}

/** Builds the input of a list operation from what the user searches for. */
export function searchInput({ columnFilters, globalFilter, sorting }: TableSearch, names: SearchInput) {
  const expression = globalFilter.trim();

  const filters = Object.fromEntries(
    columnFilters.flatMap(({ id, value }) => {
      const text = typeof value === "string" ? value.trim() : "";

      return text ? [[id, text]] : [];
    }),
  );

  return {
    ...(names.expression !== undefined && expression && { [names.expression]: expression }),
    ...(names.filters !== undefined && !expression && Object.keys(filters).length > 0 && { [names.filters]: filters }),
    ...(names.sorts !== undefined &&
      sorting.length > 0 && {
        [names.sorts]: sorting.map(({ id, desc }) => ({ field: id, direction: desc ? "desc" : "asc" })),
      }),
  };
}

function textOf(row: AppRecord, field: string) {
  const value = readPath(row, field);

  return isEmpty(value) ? "" : String(value);
}

/** Filters, sorts and pages rows that the server returned all at once. */
export function localRows(
  rows: readonly AppRecord[],
  { columnFilters, sorting }: Pick<TableSearch, "columnFilters" | "sorting">,
  {
    exact,
    pagination,
    locale,
  }: {
    /** Columns whose filter must equal the value, such as a status. The others look for a part of the text. */
    exact: ReadonlySet<string>;
    pagination?: PaginationState | undefined;
    locale: string;
  },
) {
  const collator = new Intl.Collator(locale);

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
    for (const { id, desc } of sorting) {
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
