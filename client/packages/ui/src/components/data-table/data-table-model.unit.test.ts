import { expect, test } from "vitest";
import {
  columnMeta,
  draftToFilters,
  draftToSorting,
  filtersToDraft,
  moveSort,
  sortingToDraft,
  validSortDraft,
} from "./data-table-model";
import { Features } from "../../../../../test/tags";

test("filter drafts round-trip and blank values do not filter", { tags: [Features.UiKit] }, () => {
  const draft = filtersToDraft([{ id: "username", value: "ada" }]);

  expect(draft).toEqual({ username: "ada" });

  expect(draftToFilters({ ...draft, status: "  ", name: " Ada " }, ["username", "status", "name"])).toEqual([
    { id: "username", value: "ada" },
    { id: "name", value: "Ada" },
  ]);

  expect(filtersToDraft([{ id: "x", value: undefined }])).toEqual({ x: "" });
});

test(
  "sort drafts keep priority, reject duplicates and unknown columns, and reorder",
  { tags: [Features.UiKit] },
  () => {
    const draft = sortingToDraft([
      { id: "username", desc: false },
      { id: "status", desc: true },
    ]);

    expect(draftToSorting(draft)).toEqual([
      { id: "username", desc: false },
      { id: "status", desc: true },
    ]);

    expect(validSortDraft(draft, ["username", "status"])).toBe(true);
    expect(validSortDraft(draft, ["username"])).toBe(false);
    expect(validSortDraft([...draft, { key: "z", id: "status", desc: false }], ["username", "status"])).toBe(false);
    expect(draftToSorting(moveSort(draft, "sort-0", 1)).map((sort) => sort.id)).toEqual(["status", "username"]);
    expect(moveSort(draft, "sort-0", -1)).toBe(draft);
    expect(moveSort(draft, "missing", 1)).toBe(draft);
  },
);

test("column meta defaults to an empty object", { tags: [Features.UiKit] }, () => {
  expect(columnMeta({})).toEqual({});
  expect(columnMeta({ meta: { label: "Name" } })).toEqual({ label: "Name" });
});
