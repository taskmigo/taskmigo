import { describe, expect, it } from "vitest";
import { filterInput, namesOf, sortRules, visibilityOf } from "./ticket-search-model";

describe("Ticket filter modes", () => {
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

it("sorting becomes ordered server sort rules", { meta: { requirement: ["TICKET-UI-0001"] } }, () => {
  expect(sortRules([{ id: "x", desc: true }])).toEqual([{ field: "x", direction: "desc" }]);
});

it("stored column names map to column visibility and back", { meta: { requirement: ["TICKET-UI-0001"] } }, () => {
  expect(visibilityOf(["Status"])).toEqual({ status: true, ticketTypeId: false, updatedAt: false });
  expect(namesOf(["updatedAt", "status"])).toEqual(["Status", "Updated"]);
});
