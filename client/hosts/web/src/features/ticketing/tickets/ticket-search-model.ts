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
export const defaultSort = { id: "updatedAt", desc: true, description: "Default: Updated, newest first." } as const;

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
