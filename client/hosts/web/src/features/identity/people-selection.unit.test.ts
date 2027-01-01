import { expect, test } from "vitest";
import { selectableIds } from "./people-selection.ts";
import { Features } from "../../../../../test/tags";

test(
  "retained Users and the signed-in User are skipped",
  { tags: [Features.People], meta: { testcase: ["PEOPLE-TC-0052:atcyoXWi"] } },
  () => {
    expect(
      selectableIds(
        [
          { id: "me", status: "ACTIVE" },
          { id: "a", status: "ACTIVE" },
          { id: "b", status: "RETAINED" },
          { id: undefined, status: "ACTIVE" },
          { id: "c" },
        ],
        "me",
      ),
    ).toEqual(["a", "c"]);
  },
);

test(
  "the signed-in User is recognised by the session subject, which is the username",
  { tags: [Features.People] },
  () => {
    expect(
      selectableIds(
        [
          { id: "7f1c", username: "operator", status: "ACTIVE" },
          { id: "9d2e", username: "other", status: "ACTIVE" },
        ],
        "operator",
      ),
    ).toEqual(["9d2e"]);
  },
);
