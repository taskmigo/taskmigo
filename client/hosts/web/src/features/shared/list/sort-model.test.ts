import { expect, test } from "vitest";
import { initialSortDrafts, isDefaultSort } from "./sort-model.ts";

const updated = { field: "updatedAt", direction: "desc" } as const;

test("no sorts, or exactly the default order, is the default", () => {
  expect(isDefaultSort([])).toBe(true);
  expect(isDefaultSort([updated], updated)).toBe(true);
  expect(isDefaultSort([updated])).toBe(false);
  expect(isDefaultSort([{ ...updated, direction: "asc" }], updated)).toBe(false);
  expect(isDefaultSort([updated, { field: "title", direction: "asc" }], updated)).toBe(false);
});

test("the draft starts from applied sorts, else the default, else nothing", () => {
  expect(initialSortDrafts([{ field: "title", direction: "asc" }], updated)).toEqual([
    { id: "sort-0", field: "title", direction: "asc" },
  ]);

  expect(initialSortDrafts([], updated)).toEqual([{ id: "sort-0", ...updated }]);
  expect(initialSortDrafts([])).toEqual([]);
});
