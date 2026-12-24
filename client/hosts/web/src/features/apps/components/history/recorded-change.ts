import { z } from "zod";

const recordedChange = z.object({
  field: z.string(),
  before: z.unknown().optional(),
  after: z.unknown().optional(),
  sensitive: z.boolean(),
});

/** One recorded event: who did what, when, and which values changed. */
export const recordedEvent = z.object({
  id: z.string(),
  operation: z.enum(["CREATE", "UPDATE", "DELETE"]),
  actor: z.object({ username: z.string() }),
  occurredAt: z.string(),
  changes: z.array(recordedChange),
});

export type RecordedChange = z.output<typeof recordedChange>;
export type RecordedEvent = z.output<typeof recordedEvent>;

/** How a recorded value is shown; an absent value is never confused with empty text, zero or false. */
export type HistoryValue = { kind: "absent" } | { kind: "empty" } | { kind: "text"; text: string };

export function describeValue(value: unknown): HistoryValue {
  if (value === null || value === undefined) {
    return { kind: "absent" };
  }
  if (value === "") {
    return { kind: "empty" };
  }

  if (Array.isArray(value)) {
    return value.length === 0 ? { kind: "absent" } : { kind: "text", text: value.join(", ") };
  }

  return { kind: "text", text: typeof value === "string" ? value : String(value) };
}

const longTextLength = 80;

/** Multiline or lengthy text is compared as a unified diff; everything else as before → after. */
export function isLongText(change: Pick<RecordedChange, "before" | "after">) {
  return [change.before, change.after].some(
    (value) => typeof value === "string" && (value.includes("\n") || value.length > longTextLength),
  );
}

export type TextComparison = { kind: "diff"; whitespaceOnly: boolean } | { kind: "too-large" };

/** Upper bound on compared line pairs; larger inputs fall back to the complete before and after values. */
export const maxDiffCells = 4_000_000;

function lineCount(value: string) {
  return value === "" ? 0 : value.split("\n").length;
}

function withoutWhitespace(value: string) {
  return value.replaceAll(/\s+/g, "");
}

/** Decides how a long text change is shown: as a diff (flagging whitespace-only edits) or as complete values. */
export function compareText(before: string, after: string): TextComparison {
  if ((lineCount(before) + 1) * (lineCount(after) + 1) > maxDiffCells) {
    return { kind: "too-large" };
  }

  return {
    kind: "diff",
    whitespaceOnly: before !== after && withoutWhitespace(before) === withoutWhitespace(after),
  };
}

/** Page numbers with gaps, always including the first, last and current pages. */
export function pageItems(current: number, total: number): (number | "gap")[] {
  const pages = new Set([1, total, current - 1, current, current + 1].filter((page) => page >= 1 && page <= total));
  const items: (number | "gap")[] = [];
  let previous = 0;
  for (const page of [...pages].toSorted((left, right) => left - right)) {
    if (page - previous > 1) {
      items.push("gap");
    }
    items.push(page);
    previous = page;
  }

  return items;
}
