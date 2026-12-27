import { describe, expect, it } from "vitest";
import { compareText, describeValue, isLongText, maxDiffCells, pageItems } from "./ticket-history-model";

describe("ticket history model", () => {
  it(
    "keeps absent values distinct from empty text, zero and false",
    { meta: { requirement: ["AUDIT-FR-0011"], issue: ["taskmigo/taskmigo#569"], testcase: ["TKT-416:ytCccJru"] } },
    () => {
      expect(describeValue(JSON.parse("null"))).toEqual({ kind: "absent" });
      expect(describeValue(JSON.parse("{}").missing)).toEqual({ kind: "absent" });
      expect(describeValue("")).toEqual({ kind: "empty" });
      expect(describeValue(0)).toEqual({ kind: "text", text: "0" });
      expect(describeValue(false)).toEqual({ kind: "text", text: "false" });
    },
  );

  it(
    "shows multiline or long text as a diff and short values as before and after",
    { meta: { requirement: ["AUDIT-FR-0012"], issue: ["taskmigo/taskmigo#569"], testcase: ["TKT-417:ayR3ADJl"] } },
    () => {
      expect(isLongText({ before: "OPEN", after: "DONE" })).toBe(false);
      expect(isLongText({ before: 1, after: 2 })).toBe(false);
      expect(isLongText({ before: "a\nb", after: "a" })).toBe(true);
      expect(isLongText({ before: JSON.parse("null"), after: "x".repeat(81) })).toBe(true);
    },
  );

  it(
    "reports whitespace-only changes instead of hiding them",
    { meta: { requirement: ["AUDIT-FR-0012"], issue: ["taskmigo/taskmigo#569"] } },
    () => {
      expect(compareText("a b\nc", "a  b\nc ")).toEqual({ kind: "diff", whitespaceOnly: true });
      expect(compareText("line 1\nline 2", "line 1\nchanged")).toEqual({ kind: "diff", whitespaceOnly: false });
      expect(compareText("same", "same")).toEqual({ kind: "diff", whitespaceOnly: false });
    },
  );

  it(
    "refuses to compare oversized inputs",
    { meta: { requirement: ["AUDIT-FR-0012"], issue: ["taskmigo/taskmigo#569"], testcase: ["TKT-417:ayR3ADJl"] } },
    () => {
      const huge = "x\n".repeat(Math.ceil(Math.sqrt(maxDiffCells)) + 1);
      expect(compareText(huge, huge + "y")).toEqual({ kind: "too-large" });
      expect(compareText("", "a\nb")).toEqual({ kind: "diff", whitespaceOnly: false });
    },
  );

  it(
    "builds numbered page items with gaps",
    { meta: { requirement: ["AUDIT-FR-0012"], issue: ["taskmigo/taskmigo#569"] } },
    () => {
      expect(pageItems(1, 1)).toEqual([1]);
      expect(pageItems(1, 3)).toEqual([1, 2, 3]);
      expect(pageItems(5, 10)).toEqual([1, "gap", 4, 5, 6, "gap", 10]);
      expect(pageItems(10, 10)).toEqual([1, "gap", 9, 10]);
    },
  );
});
