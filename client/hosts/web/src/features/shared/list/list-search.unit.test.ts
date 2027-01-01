import { expect, test } from "vitest";
import { filterInput, sortRules } from "./list-search.ts";
import { Features } from "../../../../../../test/tags";

test("basic filters send only trimmed non-empty fields", { tags: [Features.Search] }, () => {
  const columnFilters = [
    { id: "firstName", value: " Ada " },
    { id: "username", value: "  " },
    { id: "status", value: "ACTIVE" },
    { id: "lastName", value: 3 },
  ];

  expect(filterInput({ columnFilters, globalFilter: "" })).toEqual({ basic: { firstName: "Ada", status: "ACTIVE" } });
  expect(filterInput({ columnFilters: [], globalFilter: "" })).toEqual({});
});

test("an applied expression replaces the basic filters", { tags: [Features.Search] }, () => {
  const columnFilters = [{ id: "firstName", value: "Ada" }];

  expect(filterInput({ columnFilters, globalFilter: ' object.status == "ACTIVE" ' })).toEqual({
    expression: 'object.status == "ACTIVE"',
  });

  expect(filterInput({ columnFilters, globalFilter: " " })).toEqual({ basic: { firstName: "Ada" } });
});

test("sorting columns become ordered server sort rules", { tags: [Features.Search] }, () => {
  expect(
    sortRules([
      { id: "username", desc: true },
      { id: "status", desc: false },
    ]),
  ).toEqual([
    { field: "username", direction: "desc" },
    { field: "status", direction: "asc" },
  ]);
});
