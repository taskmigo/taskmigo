import type { ColumnFiltersState, SortingState } from "@tanstack/react-table";
import type { SortRule } from "@taskmigo/protocol";

export type ListSearch = {
  columnFilters: ColumnFiltersState;
  /** A server query expression; when present it replaces the basic column filters. */
  globalFilter: string;
  sorting: SortingState;
};

export const emptySearch: ListSearch = { columnFilters: [], globalFilter: "", sorting: [] };

export function filterInput({ columnFilters, globalFilter }: Pick<ListSearch, "columnFilters" | "globalFilter">) {
  const expression = globalFilter.trim();
  if (expression) {
    return { expression };
  }

  const basic = Object.fromEntries(
    columnFilters.flatMap(({ id, value }) => {
      const text = typeof value === "string" ? value.trim() : "";

      return text ? [[id, text]] : [];
    }),
  );

  return Object.keys(basic).length > 0 ? { basic } : {};
}

export function sortRules(sorting: SortingState): SortRule[] {
  return sorting.map(({ id, desc }) => ({ field: id, direction: desc ? "desc" : "asc" }));
}

/** One page of a searched list, as the server expects it. */
export function listInput(search: ListSearch, page: number, pageSize: number) {
  return {
    page,
    pageSize,
    ...filterInput(search),
    ...(search.sorting.length > 0 && { sorts: sortRules(search.sorting) }),
  };
}
