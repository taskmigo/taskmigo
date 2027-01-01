import { expect, test } from "vitest";
import { namesOf, visibilityOf } from "./people-search-model.ts";
import { Features } from "../../../../../test/tags";

test("stored column names map to column visibility and back", { tags: [Features.People] }, () => {
  expect(visibilityOf(["Username", "Retained at"])).toEqual({
    username: true,
    emails: false,
    status: false,
    retainedAt: true,
  });

  expect(namesOf(["retainedAt", "username"])).toEqual(["Username", "Retained at"]);
});
