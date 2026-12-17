import type { SortRule } from "@taskmigo/protocol";

export type PeopleFilter = {
  mode: "basic" | "expression";
  firstName: string;
  lastName: string;
  username: string;
  /** Empty means any status. */
  status: string;
  expression: string;
};

export type PeopleSearch = {
  filter: PeopleFilter;
  sorts: SortRule[];
};

export const emptyFilter: PeopleFilter = {
  mode: "basic",
  firstName: "",
  lastName: "",
  username: "",
  status: "",
  expression: "",
};

export const emptySearch: PeopleSearch = { filter: emptyFilter, sorts: [] };

/** Only the applied mode filters, so the count reflects the applied mode alone. */
export function filterCount(filter: PeopleFilter) {
  if (filter.mode === "expression") {
    return Number(Boolean(filter.expression.trim()));
  }

  return [filter.firstName, filter.lastName, filter.username, filter.status].filter((value) => value.trim()).length;
}

export function filterInput(filter: PeopleFilter) {
  if (filter.mode === "expression") {
    return filter.expression.trim() ? { expression: filter.expression } : {};
  }

  const basic = {
    ...(filter.firstName.trim() && { firstName: filter.firstName.trim() }),
    ...(filter.lastName.trim() && { lastName: filter.lastName.trim() }),
    ...(filter.username.trim() && { username: filter.username.trim() }),
    ...(filter.status && { status: filter.status }),
  };

  return Object.keys(basic).length > 0 ? { basic } : {};
}

export const statuses = ["ACTIVE", "SUSPENDED", "DISABLED", "RETAINED"] as const;

export const optionalColumns = ["Username", "Email", "Status", "Retained at"] as const;
export type PeopleColumn = (typeof optionalColumns)[number];
export const defaultColumns: readonly PeopleColumn[] = ["Username", "Status"];
