import { tokenize } from "@taskmigo/language";
import type { LanguageField, PlaygroundAttribute, PlaygroundDraft } from "@taskmigo/protocol";
import { completeExpression } from "#/internal/runtime/language/complete-expression.ts";
import { offsetAt } from "#/internal/runtime/language/positions.ts";
import type { AttributeCatalog, Suggestion } from "./attributes.ts";

const symbols = new Map([
  ["EQ", "=="],
  ["NE", "!="],
  ["GT", ">"],
  ["GTE", ">="],
  ["LT", "<"],
  ["LTE", "<="],
  ["CONTAINS", "contains"],
]);

const comparisons = new Set(["EQUAL", "NOT_EQUAL", "LESS", "LESS_EQUAL", "GREATER", "GREATER_EQUAL"]);
const literals = new Set(["STRING", "NUMBER", "TRUE", "FALSE"]);

const context: LanguageField[] = ["principal.id", "principal.username", "request.method", "request.path"].map(
  (reference) => ({
    path: reference,
    reference,
    valueType: "STRING",
    nullable: false,
    sortable: false,
    operators: ["==", "!="],
  }),
);

type Token = { value: string; kind?: string | undefined; start: number; end: number };

function significantTokens(source: string) {
  const tokens: Token[] = [];
  let offset = 0;

  for (const { value, kind } of tokenize(source)) {
    if (kind !== "WS" && !kind?.endsWith("_COMMENT") && value.trim()) {
      tokens.push({ value, kind, start: offset, end: offset + value.length });
    }

    offset += value.length;
  }

  return tokens;
}

/** Joins `object`, `.` and a name that end at the index, as one reference. */
function referenceBefore(tokens: readonly Token[], index: number) {
  let start = index;

  while (tokens[start]?.kind === "IDENT" && tokens[start - 1]?.kind === "DOT") {
    start -= 2;
  }

  return tokens[start]?.kind === "IDENT"
    ? tokens
        .slice(start, index + 1)
        .map(({ value }) => value)
        .join("")
    : "";
}

function literalValue(token: Token | undefined) {
  if (!token?.kind || !literals.has(token.kind)) {
    return;
  }
  if (token.kind !== "STRING") {
    return token.value;
  }

  try {
    return String(JSON.parse(token.value));
  } catch {
    // An unfinished string is not a value yet.
  }
}

/** Every reference in a condition, once, such as `object.createdBy` and `principal.id`. */
export function policyReferences(policy: string) {
  const tokens = significantTokens(policy);

  const references = tokens.flatMap((token, index) =>
    token.kind === "IDENT" && tokens[index + 1]?.kind !== "DOT" ? [referenceBefore(tokens, index)] : [],
  );

  return [...new Set(references.filter((reference) => reference.includes(".")))];
}

/** The object attributes a condition reads, each with the fixed values it is compared with. */
export function policyUse(policy: string) {
  const tokens = significantTokens(policy);
  const use = new Map<string, Set<string>>();

  for (const [index, token] of tokens.entries()) {
    if (token.kind !== "IDENT" || tokens[index + 1]?.kind === "DOT") {
      continue;
    }

    const reference = referenceBefore(tokens, index);
    if (!reference.startsWith("object.")) {
      continue;
    }

    const attribute = reference.slice("object.".length);
    const values = use.get(attribute) ?? new Set<string>();
    use.set(attribute, values);

    const next = tokens[index + 1]?.kind;
    const compared = next && (comparisons.has(next) || next === "COMMA") ? literalValue(tokens[index + 2]) : undefined;
    if (compared !== undefined) {
      values.add(compared);
    }
  }

  return use;
}

/** The attribute whose value is being written, such as after `object.severity == ` or in `contains(object.tags, `. */
function valueSlot(tokens: readonly Token[], cursor: number) {
  const before = tokens.filter(({ start }) => start < cursor);
  const last = before.at(-1);
  const writing = last !== undefined && last.value.startsWith('"') && (cursor < last.end || last.value.at(-1) !== '"');
  const separator = before.length - (writing ? 2 : 1);
  const kind = before[separator]?.kind;

  if (!kind || (!comparisons.has(kind) && kind !== "COMMA")) {
    return;
  }

  // An unfinished string swallows the rest of its line; only what is before the cursor was typed as its value.
  const end = writing && last.kind === "STRING" ? last.end : cursor;

  return {
    reference: referenceBefore(before, separator - 1),
    start: writing ? last.start : cursor,
    end,
    typed: writing ? last.value.slice(1, cursor - last.start) : "",
  };
}

/** Suggestions for the condition of a draft at the cursor. */
export function completePolicy(
  policy: string,
  cursor: number,
  scope: PlaygroundDraft["scope"],
  attributes: readonly PlaygroundAttribute[],
  catalog: AttributeCatalog,
): Suggestion[] {
  if ((scope === "request" || scope === "ui") && !policy.trim()) {
    return ["return true;", "return "].map((text) => ({
      label: text,
      detail: "",
      insertText: text,
      start: 0,
      end: policy.length,
    }));
  }

  const slot = valueSlot(significantTokens(policy), cursor);
  if (slot?.reference.startsWith("object.") && scope === "object") {
    const attribute = attributes.find(({ path }) => "object." + path === slot.reference);
    const values = attribute ? catalog.values(attribute) : [];

    if (values.length > 0) {
      return values
        .filter(({ value, label }) => (value + " " + label).toLowerCase().includes(slot.typed.toLowerCase()))
        .map(({ value, label }) => ({
          label: value,
          detail: label,
          insertText: JSON.stringify(value),
          start: slot.start,
          end: slot.end,
        }));
    }
  }

  const fields: LanguageField[] = [
    ...(scope === "object" ? attributes : []).map((attribute) => ({
      path: attribute.path,
      reference: "object." + attribute.path,
      valueType: attribute.valueType,
      nullable: attribute.nullable,
      sortable: false,
      operators: attribute.operators.flatMap((name) => symbols.get(name) ?? []),
    })),
    // A condition about the interface knows only who is looking.
    ...(scope === "ui" ? context.filter(({ path }) => path.startsWith("principal.")) : context),
  ];

  const details = new Map(attributes.map((attribute) => ["object." + attribute.path, catalog.describe(attribute)]));

  return completeExpression(policy, cursor, fields, false).flatMap(({ label, detail, textEdit }) => {
    if (!textEdit || !("range" in textEdit)) {
      return [];
    }

    const start = offsetAt(policy, textEdit.range.start);
    const end = offsetAt(policy, textEdit.range.end);

    // After a finished comparison, Enter should start a new line rather than take an operator nobody began typing.
    const unasked = start === end && (label === "&&" || label === "||");

    return start === undefined || end === undefined || unasked
      ? []
      : [{ label, detail: details.get(label) ?? detail ?? "", insertText: textEdit.newText, start, end }];
  });
}
