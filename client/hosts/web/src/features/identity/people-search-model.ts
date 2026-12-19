import type { ColumnFiltersState, SortingState } from "@tanstack/react-table";
import type { SortRule } from "@taskmigo/protocol";

export type PeopleSearch = {
  columnFilters: ColumnFiltersState;
  /** A server query expression; when present it replaces the basic column filters. */
  globalFilter: string;
  sorting: SortingState;
};

export const emptySearch: PeopleSearch = { columnFilters: [], globalFilter: "", sorting: [] };

export const statuses = ["ACTIVE", "SUSPENDED", "DISABLED", "RETAINED"] as const;

/** The stored column names stay stable so saved preferences keep working. */
export const optionalColumns = ["Username", "Email", "Status", "Retained at"] as const;
export type PeopleColumn = (typeof optionalColumns)[number];
export const defaultColumns: readonly PeopleColumn[] = ["Username", "Status"];

/** Column ids behind each stored optional column name. */
export const columnIds: Record<PeopleColumn, string> = {
  Username: "username",
  Email: "emails",
  Status: "status",
  "Retained at": "retainedAt",
};

export function filterInput({ columnFilters, globalFilter }: Pick<PeopleSearch, "columnFilters" | "globalFilter">) {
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

export function visibilityOf(columns: readonly PeopleColumn[]) {
  const shown = new Set<string>(columns);

  return Object.fromEntries(optionalColumns.map((name) => [columnIds[name], shown.has(name)]));
}

export function namesOf(visible: readonly string[]) {
  return optionalColumns.filter((name) => visible.includes(columnIds[name]));
}
