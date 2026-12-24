import type { OffsetPage, SortRule } from "@taskmigo/protocol";

/** Serialize validated pagination only; callers never supply an arbitrary URL. */
export function pageQuery({ page, pageSize }: OffsetPage) {
  return new URLSearchParams({ page: String(page), pageSize: String(pageSize) }).toString();
}

/** One page of a list in the order of its sort rules. */
export function listQuery({
  sorts,
  filterBy,
  ...page
}: OffsetPage & { sorts?: readonly SortRule[] | undefined; filterBy?: string | undefined }) {
  const query = new URLSearchParams(pageQuery(page));
  for (const { field, direction } of sorts ?? []) {
    query.append("sortBy", (direction === "desc" ? "-" : "") + field);
  }
  if (filterBy) {
    query.set("filterBy", filterBy);
  }

  return query;
}
