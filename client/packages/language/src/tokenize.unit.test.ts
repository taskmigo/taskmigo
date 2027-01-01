import { expect, test } from "vitest";
import { tokenize } from "./index";
import { Features } from "../../../test/tags";

test(
  "recognizes the canonical token names, including hidden-channel tokens",
  { tags: [Features.Access, Features.Search] },
  () => {
    const source = 'contains(object.title, "🐱") && object.estimate >= 1.2e-3 /* note */';

    expect(tokenize(source).map(({ kind }) => kind)).toEqual([
      "CONTAINS",
      "LPAREN",
      "IDENT",
      "DOT",
      "IDENT",
      "COMMA",
      "WS",
      "STRING",
      "RPAREN",
      "WS",
      "AND",
      "WS",
      "IDENT",
      "DOT",
      "IDENT",
      "WS",
      "GREATER_EQUAL",
      "WS",
      "NUMBER",
      "WS",
      "BLOCK_COMMENT",
    ]);

    expect(tokenize(source).find((token) => token.kind === "STRING")?.value).toBe('"🐱"');
    expect(tokenize(source).find((token) => token.kind === "NUMBER")?.value).toBe("1.2e-3");
  },
);

test.each([
  "",
  "object.",
  '"unfinished',
  "object.🐱title",
  'object.title == "🐱" && object.estimate >= 5',
  'object.title == "\\u0041" // comment\n',
  "/* incomplete",
  "\r\n\t",
  "@# invalid",
])("preserves every code unit in a draft: %s", { tags: [Features.Access, Features.Search] }, (source) => {
  expect(
    tokenize(source)
      .map((token) => token.value)
      .join(""),
  ).toBe(source);
});
