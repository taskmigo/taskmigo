import type { ColumnFiltersState, SortingState } from "@tanstack/react-table";
import type { TicketSortRule } from "@taskmigo/protocol";

export type TicketSearch = {
  /** Basic criteria by column id. They are kept while an expression is applied but do not filter then. */
  columnFilters: ColumnFiltersState;
  /** A server query expression; when present it is the only criterion. */
  globalFilter: string;
  sorting: SortingState;
};

export const emptySearch: TicketSearch = { columnFilters: [], globalFilter: "", sorting: [] };

/** Server order when nothing is applied. */
export const defaultSort = { id: "updatedAt", desc: true } as const;

export const optionalColumns = ["Status", "Type", "Updated"] as const;
export type TicketColumn = (typeof optionalColumns)[number];

/** Column ids behind each stored optional column name. */
export const columnIds: Record<TicketColumn, string> = { Status: "status", Type: "ticketTypeId", Updated: "updatedAt" };

export function visibilityOf(columns: readonly TicketColumn[]) {
  const shown = new Set<string>(columns);

  return Object.fromEntries(optionalColumns.map((name) => [columnIds[name], shown.has(name)]));
}

export function namesOf(visible: readonly string[]) {
  return optionalColumns.filter((name) => visible.includes(columnIds[name]));
}

function criterion(filters: ColumnFiltersState, id: string) {
  const value = filters.find((filter) => filter.id === id)?.value;

  return typeof value === "string" ? value.trim() : "";
}

export function filterInput({ columnFilters, globalFilter }: Pick<TicketSearch, "columnFilters" | "globalFilter">) {
  if (globalFilter) {
    return { expression: globalFilter };
  }

  const ticketTypeId = criterion(columnFilters, "ticketTypeId");

  return {
    search: criterion(columnFilters, "title"),
    status: criterion(columnFilters, "status"),
    ...(ticketTypeId ? { ticketTypeId } : {}),
  };
}

export function sortRules(sorting: SortingState): TicketSortRule[] {
  return sorting.map(({ id, desc }) => ({ field: id, direction: desc ? "desc" : "asc" }));
}

/** The Fields of a Ticket that are not custom ones, so no UI rule names them. */
const commonFields = new Set(["id", "ticketTypeId", "title", "status", "createdBy", "createdAt", "updatedAt"]);

export const isCustomFieldKey = (key: string) => !commonFields.has(key);

/** The custom Field keys that an expression reads; what a string or a comment says is not read. */
export function expressionFieldKeys(expression: string): string[] {
  const code = expression.replaceAll(/"(?:\\.|[^"\\])*"|\/\/[^\n]*|\/\*[\s\S]*?\*\//gu, " ");
  const keys = [...code.matchAll(/(?<![\w.])object\s*\.\s*([A-Za-z_]\w*)/gu)].map((match) => match[1] ?? "");

  return [...new Set(keys)].filter((key) => isCustomFieldKey(key));
}

export function sortFieldKeys(sorting: SortingState): string[] {
  return sorting.map(({ id }) => id).filter((key) => isCustomFieldKey(key));
}

/**
 * The search without what uses a custom Field that a screen may not show. A filter that names one is left out as a
 * whole, and only the sort rules that name one.
 */
export function shownSearch(
  search: TicketSearch,
  shows: { inFilter: (key: string) => boolean; inSort: (key: string) => boolean },
): TicketSearch {
  const filtered = expressionFieldKeys(search.globalFilter).every((key) => shows.inFilter(key));
  const sorting = search.sorting.filter(({ id }) => !isCustomFieldKey(id) || shows.inSort(id));

  if (filtered && sorting.length === search.sorting.length) {
    return search;
  }

  return filtered ? { ...search, sorting } : { columnFilters: [], globalFilter: "", sorting };
}
