import type { LanguageField, TicketSortRule } from "@taskmigo/protocol";

export type SortDraft = TicketSortRule & { id: string };

export type TicketFilter = {
  mode: "basic" | "expression";
  title: string;
  status: string;
  typeId: string;
  expression: string;
};

export type TicketSearch = {
  filter: TicketFilter;
  sorts: TicketSortRule[];
};

export const emptyFilter: TicketFilter = {
  mode: "basic",
  title: "",
  status: "",
  typeId: "all",
  expression: "",
};

export function filterCount(filter: TicketFilter) {
  if (filter.mode === "expression") {
    return Number(Boolean(filter.expression.trim()));
  }

  return Number(Boolean(filter.title.trim())) + Number(Boolean(filter.status.trim())) + Number(filter.typeId !== "all");
}

export function filterInput(filter: TicketFilter) {
  if (filter.mode === "expression") {
    return { expression: filter.expression };
  }

  return {
    search: filter.title.trim(),
    status: filter.status.trim(),
    ...(filter.typeId === "all" ? {} : { ticketTypeId: filter.typeId }),
  };
}

export function validSorts(sorts: readonly SortDraft[], fields: readonly LanguageField[]) {
  return (
    new Set(sorts.map((sort) => sort.field)).size === sorts.length &&
    sorts.every((sort) => fields.some((field) => field.path === sort.field && field.sortable))
  );
}
