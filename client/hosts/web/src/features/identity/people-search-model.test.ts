import { expect, test } from "vitest";
import { filterInput, namesOf, sortRules, visibilityOf } from "./people-search-model.ts";

test("basic filters send only trimmed non-empty fields", () => {
  const columnFilters = [
    { id: "firstName", value: " Ada " },
    { id: "username", value: "  " },
    { id: "status", value: "ACTIVE" },
    { id: "lastName", value: 3 },
  ];

  expect(filterInput({ columnFilters, globalFilter: "" })).toEqual({ basic: { firstName: "Ada", status: "ACTIVE" } });
  expect(filterInput({ columnFilters: [], globalFilter: "" })).toEqual({});
});

test("an applied expression replaces the basic filters", () => {
  const columnFilters = [{ id: "firstName", value: "Ada" }];

  expect(filterInput({ columnFilters, globalFilter: ' object.status == "ACTIVE" ' })).toEqual({
    expression: 'object.status == "ACTIVE"',
  });

  expect(filterInput({ columnFilters, globalFilter: " " })).toEqual({ basic: { firstName: "Ada" } });
});

test("sorting columns become ordered server sort rules", () => {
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

test("stored column names map to column visibility and back", () => {
  expect(visibilityOf(["Username", "Retained at"])).toEqual({
    username: true,
    emails: false,
    status: false,
    retainedAt: true,
  });

  expect(namesOf(["retainedAt", "username"])).toEqual(["Username", "Retained at"]);
});
