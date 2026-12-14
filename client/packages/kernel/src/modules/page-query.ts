import type { OffsetPage } from "@taskmigo/protocol";

/** Serialize validated pagination only; callers never supply an arbitrary URL. */
export function pageQuery({ page, pageSize }: OffsetPage) {
  return new URLSearchParams({ page: String(page), pageSize: String(pageSize) }).toString();
}
