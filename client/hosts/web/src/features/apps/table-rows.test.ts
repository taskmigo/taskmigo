import { describe, expect, it } from "vitest";
import { emptySearch, localRows, searchInput } from "./table-rows.ts";

const names = { filters: "basic", sorts: "sorts", expression: "expression" };

describe("searchInput", () => {
  it("sends only trimmed filters that have a value", () => {
    const columnFilters = [
      { id: "firstName", value: " Ada " },
      { id: "username", value: "  " },
      { id: "lastName", value: 3 },
    ];

    expect(searchInput({ ...emptySearch, columnFilters }, names)).toEqual({ basic: { firstName: "Ada" } });
    expect(searchInput(emptySearch, names)).toEqual({});
  });

  it("sends an expression in place of the filters", () => {
    const search = { ...emptySearch, columnFilters: [{ id: "firstName", value: "Ada" }], globalFilter: " a == 1 " };

    expect(searchInput(search, names)).toEqual({ expression: "a == 1" });
    expect(searchInput({ ...search, globalFilter: " " }, names)).toEqual({ basic: { firstName: "Ada" } });
  });

  it("sends the sort order of the columns", () => {
    const sorting = [
      { id: "username", desc: true },
      { id: "status", desc: false },
    ];

    expect(searchInput({ ...emptySearch, sorting }, names)).toEqual({
      sorts: [
        { field: "username", direction: "desc" },
        { field: "status", direction: "asc" },
      ],
    });
  });
});

describe("localRows", { meta: { requirement: ["USER-UI-0004"] } }, () => {
  const rows = [
    { code: "ticket_update", description: "Allows updating Tickets.", status: "ACTIVE" },
    { code: "export", status: "RETIRED" },
    { code: "ticket_create", description: "Lets a person create Tickets.", status: "ACTIVE" },
  ];

  const options = { exact: new Set(["status"]), locale: "en" };

  const codes = (search: object, more = {}) =>
    localRows(rows, { ...emptySearch, ...search }, { ...options, ...more }).page.map((row) => row["code"]);

  it("looks for a part of a text, ignoring case, and for a whole status", () => {
    expect(codes({ columnFilters: [{ id: "code", value: "TICKET_" }] })).toEqual(["ticket_update", "ticket_create"]);
    expect(codes({ columnFilters: [{ id: "description", value: "create" }] })).toEqual(["ticket_create"]);
    expect(codes({ columnFilters: [{ id: "status", value: "RET" }] })).toEqual([]);
  });

  it("sorts in either direction and otherwise keeps the order", () => {
    expect(codes({ sorting: [{ id: "code", desc: false }] })).toEqual(["export", "ticket_create", "ticket_update"]);
    expect(codes({ sorting: [{ id: "status", desc: true }] })).toEqual(["export", "ticket_update", "ticket_create"]);
  });

  it("counts all matches and returns one page", () => {
    const pagination = { pageIndex: 1, pageSize: 2 };
    const sorting = [{ id: "code", desc: false }];

    expect(localRows(rows, { ...emptySearch, sorting }, { ...options, pagination }).total).toBe(3);
    expect(codes({ sorting }, { pagination })).toEqual(["ticket_update"]);
  });
});
