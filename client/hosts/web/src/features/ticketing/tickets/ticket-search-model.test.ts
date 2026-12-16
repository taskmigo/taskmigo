import { describe, expect, it } from "vitest";
import { emptyFilter, filterCount, filterInput } from "./ticket-search-model";

describe("Ticket filter modes", () => {
  const draft = { ...emptyFilter, title: " login ", status: " Open ", typeId: "type-id", expression: "false" };

  it("uses only Basic criteria and trims search and status", () => {
    expect(filterInput(draft)).toEqual({ search: "login", status: "Open", ticketTypeId: "type-id" });
    expect(filterCount(draft)).toBe(3);
  });

  it("uses the exact expression without hidden Basic criteria", () => {
    const filter = { ...draft, mode: "expression" as const, expression: " false " };

    expect(filterInput(filter)).toEqual({ expression: " false " });
    expect(filterCount(filter)).toBe(1);
    expect(filterInput({ ...filter, expression: "" })).toEqual({ expression: "" });
    expect(filterCount({ ...filter, expression: "" })).toBe(0);
  });
});
