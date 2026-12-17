import type { LanguageField, SortRule } from "@taskmigo/protocol";

export type SortDraft = SortRule & { id: string };

export function validSorts(sorts: readonly SortDraft[], fields: readonly LanguageField[]) {
  return (
    new Set(sorts.map((sort) => sort.field)).size === sorts.length &&
    sorts.every((sort) => fields.some((field) => field.path === sort.field && field.sortable))
  );
}

/** Nothing selected, or exactly the default order, means "no explicit sort". */
export function isDefaultSort(sorts: readonly SortRule[], defaultSort?: SortRule) {
  const [only] = sorts;

  return (
    sorts.length === 0 ||
    (defaultSort !== undefined &&
      sorts.length === 1 &&
      only?.field === defaultSort.field &&
      only.direction === defaultSort.direction)
  );
}

/** The editable draft starts from the applied sorts, else from the default order, else empty. */
export function initialSortDrafts(applied: readonly SortRule[], defaultSort?: SortRule): SortDraft[] {
  const start = applied.length > 0 || !defaultSort ? applied : [defaultSort];

  return start.map((sort, index) => ({ ...sort, id: "sort-" + index }));
}
