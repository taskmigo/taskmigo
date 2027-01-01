import { describe, expect, it, test } from "vitest";
import { expressionFieldKeys, filterInput, namesOf, shownSearch, sortRules, visibilityOf } from "./ticket-search-model";
import { Features } from "../../../../../../test/tags";

describe("Ticket filter modes", { tags: [Features.Search, Features.Tickets] }, () => {
  const columnFilters = [
    { id: "title", value: " login " },
    { id: "status", value: " Open " },
    { id: "ticketTypeId", value: "type-id" },
  ];

  it("uses only Basic criteria and trims search and status", { meta: { requirement: ["TICKET-UI-0001"] } }, () => {
    expect(filterInput({ columnFilters, globalFilter: "" })).toEqual({
      search: "login",
      status: "Open",
      ticketTypeId: "type-id",
    });

    expect(filterInput({ columnFilters: [{ id: "title", value: 3 }], globalFilter: "" })).toEqual({
      search: "",
      status: "",
    });
  });

  it("uses the exact expression without hidden Basic criteria", { meta: { requirement: ["TICKET-UI-0001"] } }, () => {
    expect(filterInput({ columnFilters, globalFilter: " false " })).toEqual({ expression: " false " });
  });
});

it(
  "sorting becomes ordered server sort rules",
  { tags: [Features.Search, Features.Tickets], meta: { requirement: ["TICKET-UI-0001"] } },
  () => {
    expect(sortRules([{ id: "x", desc: true }])).toEqual([{ field: "x", direction: "desc" }]);
  },
);

it(
  "stored column names map to column visibility and back",
  { tags: [Features.Search, Features.Tickets], meta: { requirement: ["TICKET-UI-0001"] } },
  () => {
    expect(visibilityOf(["Status"])).toEqual({ status: true, ticketTypeId: false, updatedAt: false });
    expect(namesOf(["updatedAt", "status"])).toEqual(["Status", "Updated"]);
  },
);

test(
  "an expression reads the Fields that follow `object`, and nothing that a string or a comment says",
  { tags: [Features.Search, Features.Tickets] },
  () => {
    const expression = `object . salary > 1 && object.title == "object.secret" // object.note
    || any(object.areas, area => area == "x") /* object.other */ && myobject.fake == 1`;

    expect(expressionFieldKeys(expression)).toEqual(["salary", "areas"]);
  },
);

test(
  "a search leaves out the whole filter or the single sort rules that use a hidden Field",
  { tags: [Features.Search, Features.Tickets] },
  () => {
    const search = {
      columnFilters: [{ id: "status", value: "Open" }],
      globalFilter: "object.salary > 1",
      sorting: [
        { id: "salary", desc: false },
        { id: "title", desc: true },
      ],
    };

    expect(shownSearch(search, { inFilter: () => true, inSort: () => true })).toBe(search);

    expect(shownSearch(search, { inFilter: () => true, inSort: () => false })).toEqual({
      ...search,
      sorting: [{ id: "title", desc: true }],
    });

    expect(shownSearch(search, { inFilter: () => false, inSort: () => true })).toEqual({
      columnFilters: [],
      globalFilter: "",
      sorting: search.sorting,
    });
  },
);
