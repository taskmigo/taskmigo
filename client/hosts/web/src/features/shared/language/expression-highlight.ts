import { tokenize } from "@taskmigo/language";

// Color policy only. The generated lexer, not this map, recognizes syntax.
// Every visible punctuation token is styled explicitly: an unstyled text run between two syntax decorations is not
// reliably painted in the foreground color and can pick up the neighbouring decoration's color in some captures.
const colors = new Map<string, string>([
  ["CONST", "keyword"],
  ["IF", "keyword"],
  ["ELSE", "keyword"],
  ["RETURN", "keyword"],
  ["IN", "keyword"],
  ["AND", "keyword"],
  ["OR", "keyword"],
  ["TRUE", "literal"],
  ["FALSE", "literal"],
  ["NULL", "literal"],
  ["ALL", "function"],
  ["ANY", "function"],
  ["NONE", "function"],
  ["LEN", "function"],
  ["CONTAINS", "function"],
  ["EQUAL", "operator"],
  ["NOT_EQUAL", "operator"],
  ["LESS", "operator"],
  ["LESS_EQUAL", "operator"],
  ["GREATER", "operator"],
  ["GREATER_EQUAL", "operator"],
  ["ASSIGN", "operator"],
  ["ARROW", "operator"],
  ["PLUS", "operator"],
  ["MINUS", "operator"],
  ["STAR", "operator"],
  ["SLASH", "operator"],
  ["PERCENT", "operator"],
  ["NOT", "operator"],
  ["LPAREN", "operator"],
  ["RPAREN", "operator"],
  ["LBRACE", "operator"],
  ["RBRACE", "operator"],
  ["LBRACKET", "operator"],
  ["RBRACKET", "operator"],
  ["COMMA", "operator"],
  ["SEMICOLON", "operator"],
  ["STRING", "string"],
  ["NUMBER", "number"],
  ["IDENT", "property"],
  ["DOT", "property"],
  ["LINE_COMMENT", "comment"],
  ["BLOCK_COMMENT", "comment"],
]);

export function highlightExpression(source: string) {
  const highlighted: { value: string; className?: string }[] = [];

  for (const token of tokenize(source)) {
    const className = token.kind === undefined ? undefined : colors.get(token.kind);
    const previous = highlighted.at(-1);

    if (className === "property" && previous?.className === "property") {
      previous.value += token.value;
    } else {
      highlighted.push(className === undefined ? { value: token.value } : { value: token.value, className });
    }
  }

  return highlighted;
}
