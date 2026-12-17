import { expect, test } from "vitest";
import { emptyFilter, filterCount, filterInput } from "./people-search-model.ts";

test("basic filters send only trimmed non-empty fields", () => {
  const filter = { ...emptyFilter, firstName: " Ada ", username: "  ", status: "ACTIVE" };

  expect(filterCount(filter)).toBe(2);
  expect(filterInput(filter)).toEqual({ basic: { firstName: "Ada", status: "ACTIVE" } });
});

test("only the applied mode filters", () => {
  const filter = {
    ...emptyFilter,
    mode: "expression" as const,
    firstName: "Ada",
    expression: 'object.status == "ACTIVE"',
  };

  expect(filterCount(filter)).toBe(1);
  expect(filterInput(filter)).toEqual({ expression: 'object.status == "ACTIVE"' });
  expect(filterInput({ ...filter, expression: " " })).toEqual({});
  expect(filterInput({ ...emptyFilter, firstName: "Ada", mode: "basic" })).toEqual({ basic: { firstName: "Ada" } });
});
