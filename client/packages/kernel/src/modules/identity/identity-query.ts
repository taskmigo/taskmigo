type UserFilterInput = {
  basic?:
    | {
        firstName?: string | undefined;
        lastName?: string | undefined;
        username?: string | undefined;
        status?: string | undefined;
        managedBy?: string | undefined;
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

/** Free-text pick-list search over a Statement, which has a code and a description but no display name. */
export function statementFilter(search: string | undefined) {
  const term = search?.trim();

  return term ? `contains(object.code, ${literal(term)}) || contains(object.description, ${literal(term)})` : undefined;
}

/** Free-text search over what people know a person by. */
export function personFilter(search: string | undefined) {
  const term = search?.trim();

  return term
    ? ["username", "firstName", "lastName"].map((field) => `contains(object.${field}, ${literal(term)})`).join(" || ")
    : undefined;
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

  if (basic?.managedBy) {
    parts.push(`object.managingOrganizationId == ${literal(basic.managedBy)}`);
  }

  return parts.length > 0 ? parts.join(" && ") : undefined;
}
