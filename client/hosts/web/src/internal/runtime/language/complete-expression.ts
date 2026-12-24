import { tokenize } from "@taskmigo/language";
import type { LanguageField } from "@taskmigo/protocol";
import type { CompletionItem } from "vscode-languageserver-protocol";
import { positionAt } from "#/internal/runtime/language/positions.ts";

const referencePart = new Set(["IDENT", "DOT"]);

const comparisonPart = new Set([
  "ASSIGN",
  "EQUAL",
  "NOT",
  "NOT_EQUAL",
  "LESS",
  "LESS_EQUAL",
  "GREATER",
  "GREATER_EQUAL",
]);

const operandStart = new Set(["AND", "OR", "LPAREN", "NOT", "RETURN"]);

const words = [
  { label: "true", detail: "Match all" },
  { label: "false", detail: "Match none" },
];

function locate(source: string) {
  let offset = 0;

  return tokenize(source).map((token) => {
    const start = offset;
    offset += token.value.length;

    return { ...token, start, end: offset };
  });
}

export function completeExpression(
  source: string,
  cursor: number,
  fields: readonly LanguageField[],
  syntaxValid: boolean,
): CompletionItem[] {
  const tokens = locate(source);
  // A comment or string is an opaque generated token. An unmatched lexer segment can
  // include an incomplete string, so it must not contribute a field prefix.
  if (
    tokens.some(
      ({ start, end, kind }) =>
        start < cursor &&
        (kind === "LINE_COMMENT" ? cursor <= end : cursor < end) &&
        (!kind || kind === "STRING" || kind.endsWith("_COMMENT")),
    )
  ) {
    return [];
  }

  const prefix = tokens.filter(({ start, kind }) => start < cursor && kind !== "WS" && !kind?.endsWith("_COMMENT"));
  const last = prefix.at(-1);
  const result: CompletionItem[] = [];

  function add(label: string, detail: string, newText = label, start = cursor, end = cursor) {
    if (result.length < 30) {
      result.push({
        label,
        detail,
        textEdit: { newText, range: { start: positionAt(source, start), end: positionAt(source, end) } },
      });
    }
  }

  let operatorStart = cursor;
  let index = prefix.length - 1;
  while (index >= 0) {
    const token = prefix[index];
    if (!token?.kind || !comparisonPart.has(token.kind) || token.end < operatorStart) {
      break;
    }

    operatorStart = token.start;
    index--;
  }

  const referenceEnd = Math.min(prefix[index]?.end ?? 0, operatorStart);
  let referenceStart = referenceEnd;
  while (index >= 0) {
    const token = prefix[index];
    if (!token?.kind || !referencePart.has(token.kind) || token.end < referenceStart) {
      break;
    }

    referenceStart = token.start;
    index--;
  }

  const reference = source.slice(referenceStart, referenceEnd);
  const partial = source.slice(operatorStart, cursor);
  const clipped = tokens.find(({ start, end }) => start <= cursor && cursor < end);
  if (reference.includes(".") && referenceEnd === cursor) {
    for (const field of fields) {
      if (field.reference.startsWith(reference)) {
        add(
          field.reference,
          field.valueType,
          field.reference,
          referenceStart,
          clipped?.kind === "IDENT" ? clipped.end : cursor,
        );
      }
    }
  }
  if (reference && /^\s*$/.test(source.slice(referenceEnd, operatorStart))) {
    const field = fields.find((candidate) => candidate.reference === reference);
    for (const operator of field?.operators ?? []) {
      if (operator === "contains") {
        if (field && partial === "") {
          add(operator, "Text containment", "contains(" + field.reference + ', "")', referenceStart);
        }
      } else if (field && operator.startsWith(partial)) {
        const separator = /\s$/.test(source.slice(0, operatorStart)) ? "" : " ";

        add(
          operator,
          field.valueType,
          separator + operator + " ",
          operatorStart,
          clipped?.kind && comparisonPart.has(clipped.kind) ? clipped.end : cursor,
        );
      }
    }
  }

  const previous = prefix.at(-2);
  const word = last?.kind === "IDENT" && cursor <= last.end ? source.slice(last.start, cursor) : "";
  const startsOperand = !last || Boolean(last.kind && operandStart.has(last.kind));
  if (startsOperand || (word && (!previous || (previous.kind && operandStart.has(previous.kind))))) {
    const start = word && last ? last.start : cursor;
    const end = word && last ? last.end : cursor;
    for (const field of fields) {
      if (field.reference.startsWith(word)) {
        add(field.reference, field.valueType, field.reference, start, end);
      }
    }
    for (const option of words) {
      if (option.label.startsWith(word)) {
        add(option.label, option.detail, option.label, start, end);
      }
    }
  }

  const [operator, tokenBefore] = prefix.slice(-2).toReversed();
  if (operator && (operator.kind === "EQUAL" || operator.kind === "NOT_EQUAL")) {
    const field = fields.find(
      (candidate) =>
        tokenBefore?.end !== undefined &&
        source.slice(tokenBefore.end - candidate.reference.length, tokenBefore.end) === candidate.reference &&
        candidate.operators.includes(operator.value),
    );

    if (field?.valueType === "BOOLEAN") {
      add("true", field.valueType);
      add("false", field.valueType);
    }
    if (field?.nullable) {
      add("null", "Absent value");
    }
  }

  if (syntaxValid && cursor === source.length && source.trim() && !reference && result.length === 0) {
    add("&&", "Match all", "\n&& ");
    add("||", "Match any", "\n|| ");
  }

  return result;
}
