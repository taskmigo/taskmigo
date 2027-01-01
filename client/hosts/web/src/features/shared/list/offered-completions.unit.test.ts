import { expect, test } from "vitest";
import { offeredCompletions } from "./offered-completions.ts";
import { Features } from "../../../../../../test/tags";

test(
  "a Field that a screen may not show is not suggested by its expression editor",
  { tags: [Features.Access, Features.Search], meta: { requirement: ["AUTHORIZATION-FR-0022"] } },
  () => {
    const fields = [
      { path: "salary", reference: "object.salary" },
      { path: "team", reference: "object.team" },
    ];

    const candidates = [{ label: "object.salary" }, { label: "object.team" }, { label: "true" }];

    expect(offeredCompletions(candidates, fields, (path) => path === "salary")).toEqual([
      { label: "object.team" },
      { label: "true" },
    ]);
  },
);
