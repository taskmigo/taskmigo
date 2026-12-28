import type { AccessScope, OffsetPage, SortRule } from "@taskmigo/protocol";

/** Serialize validated pagination only; callers never supply an arbitrary URL. */
export function pageQuery({ page, pageSize }: OffsetPage) {
  return new URLSearchParams({ page: String(page), pageSize: String(pageSize) }).toString();
}

/** One page of a list in the order of its sort rules. */
export function listQuery({
  sorts,
  filterBy,
  accessScope,
  ...page
}: OffsetPage & {
  sorts?: readonly SortRule[] | undefined;
  filterBy?: string | undefined;
  accessScope?: AccessScope | undefined;
}) {
  const query = new URLSearchParams([...new URLSearchParams(pageQuery(page)), ...selection(accessScope)]);
  for (const { field, direction } of sorts ?? []) {
    query.append("sortBy", (direction === "desc" ? "-" : "") + field);
  }
  if (filterBy) {
    query.set("filterBy", filterBy);
  }

  return query;
}

/** The address of an operation on access rules, in the chosen Organization or Project instead of the Instance. */
export function inAccessScope(path: `/${string}`, accessScope: AccessScope | undefined): `/${string}` {
  const query = selection(accessScope).toString();

  return query ? `${path}${path.includes("?") ? "&" : "?"}${query}` : path;
}

function selection(accessScope: AccessScope | undefined) {
  const query = new URLSearchParams();
  if (accessScope) {
    query.set("organizationId", accessScope.organizationId);
  }
  if (accessScope?.projectId) {
    query.set("projectId", accessScope.projectId);
  }

  return query;
}
