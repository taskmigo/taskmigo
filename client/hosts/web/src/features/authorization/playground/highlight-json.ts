import { visit } from "jsonc-parser";

type Range = { start: number; end: number; className: string };

const literals = new Map([
  ["string", "string"],
  ["number", "number"],
]);

/** Colors the JSON of an input. Unfinished text keeps every character, so the editor never loses its decorations. */
export function highlightJson(source: string) {
  const ranges: Range[] = [];

  const add = (className: string) => (offset: number, length: number) =>
    void ranges.push({ start: offset, end: offset + length, className });

  const punctuation = add("operator");

  visit(
    source,
    {
      onObjectBegin: punctuation,
      onObjectEnd: punctuation,
      onArrayBegin: punctuation,
      onArrayEnd: punctuation,
      onSeparator: (_character, offset, length) => punctuation(offset, length),
      onObjectProperty: (_property, offset, length) => add("property")(offset, length),
      onLiteralValue: (value, offset, length) => add(literals.get(typeof value) ?? "literal")(offset, length),
    },
    { disallowComments: true },
  );

  const tokens: { value: string; className?: string }[] = [];
  let cursor = 0;

  for (const { start, end, className } of ranges.toSorted((left, right) => left.start - right.start)) {
    if (start < cursor || end <= start) {
      continue;
    }
    if (start > cursor) {
      tokens.push({ value: source.slice(cursor, start) });
    }

    tokens.push({ value: source.slice(start, end), className });
    cursor = end;
  }

  return cursor < source.length ? [...tokens, { value: source.slice(cursor) }] : tokens;
}
