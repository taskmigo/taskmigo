import type { TicketHistoryChange } from "@taskmigo/protocol";

/** How a recorded value is shown; an absent value is never confused with empty text, zero or false. */
export type HistoryValue = { kind: "absent" } | { kind: "empty" } | { kind: "text"; text: string };

export function describeValue(value: unknown): HistoryValue {
  if (value === null || value === undefined) {
    return { kind: "absent" };
  }
  if (value === "") {
    return { kind: "empty" };
  }

  return { kind: "text", text: typeof value === "string" ? value : String(value) };
}

const longTextLength = 80;

/** Multiline or lengthy text is compared as a unified diff; everything else as before → after. */
export function isLongText(change: Pick<TicketHistoryChange, "before" | "after">) {
  return [change.before, change.after].some(
    (value) => typeof value === "string" && (value.includes("\n") || value.length > longTextLength),
  );
}

export type DiffLine = { type: "equal" | "add" | "remove"; text: string };
/** A line with its stable position in the full diff, used as a render key. */
export type PositionedLine = DiffLine & { position: number };
export type DiffSegment =
  | { kind: "lines"; start: number; lines: PositionedLine[] }
  | { kind: "collapsed"; start: number; lines: PositionedLine[] };
export type TextDiff = { kind: "diff"; segments: DiffSegment[]; whitespaceOnly: boolean } | { kind: "too-large" };

/** Upper bound on compared line pairs; larger inputs fall back to the complete before and after values. */
export const maxDiffCells = 4_000_000;
const contextLines = 3;

function lines(value: string) {
  return value === "" ? [] : value.split("\n");
}

/** Exact line-level diff; carriage returns and trailing spaces remain part of a line so no change is hidden. */
export function diffText(before: string, after: string): TextDiff {
  const a = lines(before);
  const b = lines(after);
  if ((a.length + 1) * (b.length + 1) > maxDiffCells) {
    return { kind: "too-large" };
  }

  const width = b.length + 1;
  const table = new Uint32Array((a.length + 1) * width);
  for (let row = a.length - 1; row >= 0; row--) {
    for (let column = b.length - 1; column >= 0; column--) {
      table[row * width + column] =
        a[row] === b[column]
          ? table[(row + 1) * width + column + 1]! + 1
          : Math.max(table[(row + 1) * width + column]!, table[row * width + column + 1]!);
    }
  }

  const ops: DiffLine[] = [];
  let row = 0;
  let column = 0;
  while (row < a.length && column < b.length) {
    if (a[row] === b[column]) {
      ops.push({ type: "equal", text: a[row]! });
      row++;
      column++;
    } else if (table[(row + 1) * width + column]! >= table[row * width + column + 1]!) {
      ops.push({ type: "remove", text: a[row++]! });
    } else {
      ops.push({ type: "add", text: b[column++]! });
    }
  }
  while (row < a.length) {
    ops.push({ type: "remove", text: a[row++]! });
  }
  while (column < b.length) {
    ops.push({ type: "add", text: b[column++]! });
  }

  return {
    kind: "diff",
    segments: collapse(ops),
    whitespaceOnly: before !== after && withoutWhitespace(before) === withoutWhitespace(after),
  };
}

function withoutWhitespace(value: string) {
  return value.replaceAll(/\s+/g, "");
}

/** Keep a few unchanged lines around each change and fold longer unchanged runs. */
function collapse(ops: DiffLine[]): DiffSegment[] {
  const keep = ops.map(() => false);
  for (const [index, op] of ops.entries()) {
    if (op.type === "equal") {
      continue;
    }

    for (let near = Math.max(0, index - contextLines); near <= Math.min(ops.length - 1, index + contextLines); near++) {
      keep[near] = true;
    }
  }

  const segments: DiffSegment[] = [];
  let index = 0;
  while (index < ops.length) {
    const visible = keep[index]!;
    const start = index;
    while (index < ops.length && keep[index] === visible) {
      index++;
    }

    segments.push({
      kind: visible ? "lines" : "collapsed",
      start,
      lines: ops.slice(start, index).map((line, offset) => ({ ...line, position: start + offset })),
    });
  }

  return segments;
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
