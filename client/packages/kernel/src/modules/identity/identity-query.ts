import type { SortRule } from "@taskmigo/protocol";

type UserFilterInput = {
  basic?:
    | {
        firstName?: string | undefined;
        lastName?: string | undefined;
        username?: string | undefined;
        status?: string | undefined;
      }
    | undefined;
  expression?: string | undefined;
};

/** Quote a user-typed value as a string literal of the query language. */
export function literal(value: string) {
  return JSON.stringify(value);
}

/** Free-text pick-list search over display name and code. */
export function assignableFilter(search: string | undefined) {
  const term = search?.trim();

  return term ? `contains(object.displayName, ${literal(term)}) || contains(object.code, ${literal(term)})` : undefined;
}

/** An expression wins over the basic fields; empty values are ignored. */
export function userFilter({ basic, expression }: UserFilterInput) {
  if (expression?.trim()) {
    return expression;
  }

  const parts = [
    ["firstName", basic?.firstName],
    ["lastName", basic?.lastName],
    ["username", basic?.username],
  ].flatMap(([field, value]) => (value?.trim() ? [`contains(object.${field}, ${literal(value.trim())})`] : []));

  if (basic?.status) {
    parts.push(`object.status == ${literal(basic.status)}`);
  }

  return parts.length > 0 ? parts.join(" && ") : undefined;
}

export function userSortQuery(sorts: readonly SortRule[] | undefined) {
  return (sorts ?? []).map((rule) => (rule.direction === "desc" ? "-" : "") + rule.field);
}
