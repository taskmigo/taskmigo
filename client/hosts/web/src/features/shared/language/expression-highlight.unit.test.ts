import { describe, expect, it } from "vitest";
import { highlightExpression } from "./expression-highlight";
import { Features } from "../../../../../../test/tags";

describe("expression presentation tokens", { tags: [Features.Access, Features.Search] }, () => {
  it.each([
    'object.status == "Open" && (object.estimate >= 5 || object.estimate == null)',
    'contains(object.title, "未完成")',
    '"🐱" && object.estimate >= 5',
    "object.🐱title",
    'object.title == "unfinished',
    "// object.foo == 5\nobject.score >= 1.2e-3",
    '"unfinished',
    "object.",
    "<script>alert(1)</script>\n\n",
    "",
  ])("reconstructs the exact draft: %s", (source) => {
    expect(
      highlightExpression(source)
        .map((token) => token.value)
        .join(""),
    ).toBe(source);
  });

  it("colors references, literals, operators and calls without claiming validity", () => {
    const tokens = highlightExpression('contains(object.title, "Open") && object.score >= 5 || null');
    const colored = tokens.filter((token) => token.className).map(({ value, className }) => [value, className]);

    expect(colored).toEqual([
      ["contains", "function"],
      ["(", "operator"],
      ["object.title", "property"],
      [",", "operator"],
      ['"Open"', "string"],
      [")", "operator"],
      ["&&", "keyword"],
      ["object.score", "property"],
      [">=", "operator"],
      ["5", "number"],
      ["||", "keyword"],
      ["null", "literal"],
    ]);
  });

  it("styles every punctuation token so no visible text is left unstyled between decorations", () => {
    const source = 'contains(object.username, "a") && [1; 2] || {null}';

    const unstyled = highlightExpression(source)
      .filter((token) => token.className === undefined)
      .map((token) => token.value);

    expect(unstyled.every((value) => value.trim() === "")).toBe(true);

    expect(highlightExpression(source).find((token) => token.value === ",")).toEqual({
      value: ",",
      className: "operator",
    });
  });

  it("does not color apparent code inside strings or comments", () => {
    expect(highlightExpression('// object.score >= 5\n"object.title"').filter((token) => token.className)).toEqual([
      { value: "// object.score >= 5", className: "comment" },
      { value: '"object.title"', className: "string" },
    ]);
  });
});
