import { expect, test } from "vitest";
import { initialDiscussions, hasDrafts, textProblem, withComment } from "./discussion-state.ts";
import { Features } from "../../../../../../test/tags";

test(
  "only text that says something is a draft",
  { tags: [Features.Tickets], meta: { requirement: ["TICKET-UI-0006"] } },
  () => {
    expect(hasDrafts(initialDiscussions)).toBe(false);
    expect(hasDrafts({ ...initialDiscussions, title: " " })).toBe(false);
    expect(hasDrafts({ ...initialDiscussions, description: "Text" })).toBe(true);

    const drafts = withComment(initialDiscussions, "one", "Text");

    expect(hasDrafts(drafts)).toBe(true);
    expect(hasDrafts(withComment(drafts, "one", ""))).toBe(false);
  },
);

test(
  "limits count what a person sees as one character",
  { tags: [Features.Tickets], meta: { requirement: ["TICKET-FR-0008", "TICKET-FR-0009", "GENERAL-FR-0001"] } },
  () => {
    const family = "👨‍👩‍👧";

    expect(textProblem(" \n", 200)).toEqual({ kind: "blank" });
    expect(textProblem(family.repeat(200), 200)).toBeUndefined();
    expect(textProblem(family.repeat(201), 200)).toEqual({ kind: "long", count: 201, max: 200 });
  },
);
