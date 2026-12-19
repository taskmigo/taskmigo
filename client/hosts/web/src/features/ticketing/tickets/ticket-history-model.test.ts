import { describe, expect, it } from "vitest";
import { describeValue, diffText, isLongText, maxDiffCells, pageItems } from "./ticket-history-model";

describe("ticket history model", () => {
  it(
    "keeps absent values distinct from empty text, zero and false",
    { meta: { requirement: ["AUDIT-FR-0011"], issue: ["taskmigo/taskmigo#569"] } },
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
    { meta: { requirement: ["AUDIT-FR-0012"], issue: ["taskmigo/taskmigo#569"] } },
    () => {
      expect(isLongText({ before: "OPEN", after: "DONE" })).toBe(false);
      expect(isLongText({ before: 1, after: 2 })).toBe(false);
      expect(isLongText({ before: "a\nb", after: "a" })).toBe(true);
      expect(isLongText({ before: JSON.parse("null"), after: "x".repeat(81) })).toBe(true);
    },
  );

  it(
    "emphasizes additions and deletions and folds unchanged context",
    { meta: { requirement: ["AUDIT-FR-0012"], issue: ["taskmigo/taskmigo#569"] } },
    () => {
      const before = Array.from({ length: 20 }, (_, index) => `line ${index}`).join("\n");
      const after = before.replace("line 10", "changed 10");

      const diff = diffText(before, after);

      expect(diff.kind).toBe("diff");

      if (diff.kind !== "diff") {
        return;
      }

      const changed = diff.segments.flatMap((segment) => segment.lines).filter((line) => line.type !== "equal");

      expect(changed.map(({ type, text }) => ({ type, text }))).toEqual([
        { type: "remove", text: "line 10" },
        { type: "add", text: "changed 10" },
      ]);

      expect(diff.segments.filter((segment) => segment.kind === "collapsed")).toHaveLength(2);
      expect(diff.whitespaceOnly).toBe(false);
    },
  );

  it(
    "reports whitespace-only changes instead of hiding them",
    { meta: { requirement: ["AUDIT-FR-0012"], issue: ["taskmigo/taskmigo#569"] } },
    () => {
      const diff = diffText("a b\nc", "a  b\nc ");

      expect(diff.kind === "diff" && diff.whitespaceOnly).toBe(true);

      expect(
        diff.kind === "diff" &&
          diff.segments.flatMap((segment) => segment.lines).filter((line) => line.type !== "equal"),
      ).toHaveLength(4);
    },
  );

  it(
    "handles added and removed whole values and refuses oversized inputs",
    { meta: { requirement: ["AUDIT-FR-0012"], issue: ["taskmigo/taskmigo#569"] } },
    () => {
      expect(diffText("", "a\nb")).toEqual({
        kind: "diff",
        whitespaceOnly: false,
        segments: [
          {
            kind: "lines",
            start: 0,
            lines: [
              { type: "add", text: "a", position: 0 },
              { type: "add", text: "b", position: 1 },
            ],
          },
        ],
      });

      const huge = "x\n".repeat(Math.ceil(Math.sqrt(maxDiffCells)) + 1);
      expect(diffText(huge, huge + "y")).toEqual({ kind: "too-large" });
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
