import { expect, test } from "vitest";
import { checkSyntax } from "@taskmigo/language";
import type { LanguageField } from "@taskmigo/protocol";
import { completeExpression } from "./complete-expression";
import { offsetAt, positionAt } from "./positions";
import { Features } from "../../../../../../test/tags";

const fields: LanguageField[] = [
  {
    path: "score",
    reference: "object.score",
    valueType: "NUMBER",
    nullable: true,
    sortable: true,
    operators: ["==", ">="],
  },
  { path: "flag", reference: "object.flag", valueType: "BOOLEAN", nullable: false, sortable: false, operators: ["=="] },
];

function complete(source: string, cursor = source.length) {
  return completeExpression(source, cursor, fields, checkSyntax(source)?.length === 0).map(({ label, textEdit }) => {
    if (!textEdit || !("range" in textEdit)) {
      throw new Error("Expected a standard LSP text edit");
    }

    return {
      label,
      insertText: textEdit.newText,
      start: offsetAt(source, textEdit.range.start),
      end: offsetAt(source, textEdit.range.end),
    };
  });
}

test(
  "matches the backend completion fixtures for field names, operators and replacement ranges",
  { tags: [Features.Search], meta: { testcase: ["SEARCH-TC-0013:pE7evQty"] } },
  () => {
    expect(complete("object.sc")).toEqual([{ label: "object.score", insertText: "object.score", start: 0, end: 9 }]);
    expect(complete("object.score ").map(({ label }) => label)).toEqual(["==", ">="]);
    expect(complete("object.score >")).toEqual([{ label: ">=", insertText: ">= ", start: 13, end: 14 }]);
    expect(complete("object.score").map(({ label }) => label)).toContain(">=");
    expect(complete("notobject.sc")).toEqual([]);
    expect(complete('"object.sc')).toEqual([]);
    expect(complete("// object.sc")).toEqual([]);
  },
);

test(
  "uses UTF-16 replacement ranges inside nested expressions and never rewrites the suffix",
  { tags: [Features.Search] },
  () => {
    const source = "/* 🐱 */\n(object.score == 3)";
    const range = { start: source.indexOf("object"), end: source.indexOf(" == ") };

    expect(complete(source, range.end - 2)).toEqual([{ label: "object.score", insertText: "object.score", ...range }]);
    expect(positionAt(source, range.start)).toEqual({ line: 1, character: 1 });
    expect(positionAt(source, 7)).toEqual({ line: 0, character: 7 });
  },
);

test("uses only declared types and nullability for literal suggestions", { tags: [Features.Search] }, () => {
  expect(complete("object.flag == ").map(({ label }) => label)).toEqual(["true", "false"]);
  expect(complete("object.score == ").map(({ label }) => label)).toEqual(["null"]);
  expect(complete("object.score > ")).toEqual([]);
});
