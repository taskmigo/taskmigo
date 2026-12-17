import { CharStream } from "antlr4";
import EmbeddedLanguageLexer from "./generated/EmbeddedLanguageLexer.js";

type LexicalToken = { value: string; kind?: string | undefined };

/** Tokenize using the generated grammar; never infer validity or discard draft text. */
export function tokenize(source: string): LexicalToken[] {
  // ANTLR code-point positions must be converted to JavaScript UTF-16 positions.
  const offsets = [0];
  let offset = 0;

  for (const character of source) {
    offset += character.length;
    offsets.push(offset);
  }

  const lexer = new EmbeddedLanguageLexer(new CharStream(source, true));

  lexer.removeErrorListeners();

  const segments: LexicalToken[] = [];
  let cursor = 0;

  for (const token of lexer.getAllTokens()) {
    const start = offsets[token.start];
    const end = offsets[token.stop + 1];

    if (start === undefined || end === undefined || start < cursor || end <= start) {
      return [{ value: source }];
    }
    if (start > cursor) {
      segments.push({ value: source.slice(cursor, start) });
    }

    segments.push({
      value: source.slice(start, end),
      kind: EmbeddedLanguageLexer.symbolicNames[token.type] ?? undefined,
    });

    cursor = end;
  }

  if (cursor < source.length) {
    segments.push({ value: source.slice(cursor) });
  }

  return segments;
}

export { checkSyntax, validateSyntax, type SyntaxDiagnostic } from "#/syntax-validation.ts";
