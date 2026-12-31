import { describe, expect, it } from "vitest";
import { all, chosenSource } from "./directory-view.ts";

describe("chosenSource", () => {
  const sources = [{ id: "a", key: "a", name: "A", archived: false }];

  it("keeps a source that the directory reads and drops one that it no longer reads", () => {
    expect(chosenSource("a", sources)).toBe("a");
    expect(chosenSource("b", sources)).toBe(all);
  });
});
