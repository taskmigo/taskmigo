import { describe, expect, it } from "vitest";
import { all, chosenSource } from "./directory-view.ts";
import { Features } from "../../../../../../test/tags";

describe("chosenSource", { tags: [Features.Access, Features.Organizations, Features.People] }, () => {
  const sources = [
    { id: "a", key: "a", name: "A", archived: false },
    { id: "b", key: "b", name: "B", archived: true },
  ];

  it("keeps a source that the directory reads and drops one that it no longer reads", () => {
    const both = { organizationId: "a", includeDescendants: true, sources };

    expect(chosenSource("b", both)).toBe("b");
    expect(chosenSource("c", both)).toBe(all);
    expect(chosenSource("a", { ...both, includeDescendants: false })).toBe("a");
    expect(chosenSource("b", { ...both, includeDescendants: false })).toBe(all);
  });
});
