import { expect, test } from "vitest";
import { decodeColumns } from "./use-columns.ts";
import { Features } from "../../../../../../test/tags";

const all = ["Status", "Type", "Updated"] as const;
const defaults = ["Status"] as const;

test("a corrupt stored value yields the defaults", { tags: [Features.Search] }, () => {
  expect(decodeColumns("{not json", all, defaults)).toEqual(["Status"]);
  expect(decodeColumns('"Status"', all, defaults)).toEqual(["Status"]);
});

test("unknown names are dropped and the stored order follows the full list", { tags: [Features.Search] }, () => {
  expect(decodeColumns('["Updated","Gone","Status"]', all, defaults)).toEqual(["Status", "Updated"]);
});
