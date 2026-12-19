import type { ColumnFiltersState, SortingState } from "@tanstack/react-table";
import type { ReactNode } from "react";

export type FilterOption = {
  value: string;
  label: string;
  /** Shown in place of the label, for example a badge. */
  node?: ReactNode;
  /** Shown in the open list in place of `node`, for example the badge variant for a popover surface. */
  itemNode?: ReactNode;
};

/** Column metadata read by the DataTable toolbar. Set it through the column definition's `meta`. */
export interface DataTableColumnMeta {
  /** Name shown in the Columns, Sort and Filter controls. Columns without a label are not offered. */
  label?: string;
  /** The server field the column sorts by when it differs from the column id. */
  sortField?: string;
  /** A basic filter control for the column. */
  filter?:
    | { kind: "text"; placeholder?: string; ariaLabel?: string; label?: string }
    | { kind: "select"; anyLabel: string; options: readonly FilterOption[]; ariaLabel?: string; label?: string };
  /** Classes for the column's body cells. */
  cellClassName?: string;
  /** The column only exists for filtering and sorting; it is never rendered or offered under Columns. */
  filterOnly?: boolean;
}

/** What the toolbar needs to know about a column, independent of the row type. */
export interface ToolbarColumn {
  id: string;
  label: string;
  canSort: boolean;
  canHide: boolean;
  visible: boolean;
  filter: DataTableColumnMeta["filter"];
  filterOnly: boolean;
}

export function columnMeta(definition: { meta?: unknown }): DataTableColumnMeta {
  return (definition.meta ?? {}) as DataTableColumnMeta;
}

export type FilterDraft = Record<string, string>;

export function filtersToDraft(filters: ColumnFiltersState): FilterDraft {
  return Object.fromEntries(filters.map((filter) => [filter.id, String(filter.value ?? "")]));
}

/** Blank values do not filter. The order follows the filterable columns. */
export function draftToFilters(draft: FilterDraft, order: readonly string[]): ColumnFiltersState {
  return order.flatMap((id) => {
    const value = (draft[id] ?? "").trim();

    return value ? [{ id, value }] : [];
  });
}

export type SortDraft = { key: string; id: string; desc: boolean };

export function sortingToDraft(sorting: SortingState): SortDraft[] {
  return sorting.map((sort, index) => ({ key: "sort-" + index, id: sort.id, desc: sort.desc }));
}

export function draftToSorting(draft: readonly SortDraft[]): SortingState {
  return draft.map(({ id, desc }) => ({ id, desc }));
}

export function validSortDraft(draft: readonly SortDraft[], sortable: readonly string[]) {
  const known = new Set(sortable);

  return new Set(draft.map((sort) => sort.id)).size === draft.length && draft.every((sort) => known.has(sort.id));
}

export function moveSort(draft: SortDraft[], key: string, direction: -1 | 1) {
  const index = draft.findIndex((sort) => sort.key === key);
  const target = index + direction;
  const current = draft[index];
  const other = draft[target];
  if (!current || !other) {
    return draft;
  }

  const reordered = [...draft];
  reordered[index] = other;
  reordered[target] = current;

  return reordered;
}

/** A field the Sort control offers; the id is the sorting state id and the server sort field. */
export interface SortField {
  id: string;
  label: string;
}

/** Sortable fields that do not map one-to-one to columns, for example a server schema with custom fields. */
export interface SortFieldsModel {
  fields: readonly SortField[];
  state: "ready" | "loading" | "unavailable";
  retry: () => void;
}

/** The order used when nothing is applied. Applying exactly this order means "no explicit sort". */
export interface DefaultSort {
  id: string;
  desc: boolean;
  description: string;
}

/** Nothing selected, or exactly the default order, is no explicit sort. */
export function isDefaultSort(draft: readonly SortDraft[], defaultSort?: DefaultSort) {
  const [only] = draft;

  return (
    draft.length === 0 ||
    (defaultSort !== undefined && draft.length === 1 && only?.id === defaultSort.id && only.desc === defaultSort.desc)
  );
}

/** The editable draft starts from the applied sorting, else from the default order, else empty. */
export function initialSortDraft(applied: SortingState, defaultSort?: DefaultSort): SortDraft[] {
  return sortingToDraft(
    applied.length > 0 || !defaultSort ? applied : [{ id: defaultSort.id, desc: defaultSort.desc }],
  );
}
