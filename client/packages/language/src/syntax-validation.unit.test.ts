import { describe, expect, it } from "vitest";
import { validateSyntax } from "#/syntax-validation.ts";
import { Features } from "../../../test/tags";

describe("generated expression syntax validation", { tags: [Features.Access, Features.Search] }, () => {
  it.each(["", "true", 'object.estimate >= "five"', 'contains(object.title, "🐱")', "object.unknown == 1"])(
    "does not invent semantic errors for %s",
    (source) => expect(validateSyntax(source)).toEqual([]),
  );

  it.each(["object.estimate >=", "(object.estimate > 5", 'object.title == "unfinished', "object.status === 1"])(
    "reports malformed source %s",
    (source) => expect(validateSyntax(source).length).toBeGreaterThan(0),
  );

  it("uses UTF-16 offsets after supplementary characters", () => {
    const source = "/*🐱*/ object.estimate === 5";
    const [diagnostic] = validateSyntax(source);

    expect(diagnostic?.from).toBe(source.lastIndexOf("="));
    expect(diagnostic?.to).toBe(source.lastIndexOf("=") + 1);
  });

  it("defers deep or oversized drafts to server validation", () => {
    expect(validateSyntax("(".repeat(100) + "true" + ")".repeat(100))).toEqual([]);
    expect(validateSyntax("!".repeat(1000) + "true")).toEqual([]);
  });
});
