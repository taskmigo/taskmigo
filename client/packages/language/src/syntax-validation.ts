import { CharStream, CommonTokenStream, ErrorListener, type Recognizer, Token } from "antlr4";
import EmbeddedLanguageLexer from "./generated/EmbeddedLanguageLexer.js";
import EmbeddedLanguageParser from "./generated/EmbeddedLanguageParser.js";

export type SyntaxDiagnostic = { from: number; to: number; severity: "error"; message: string };

/** Advisory syntax checks only. The server owns semantic validity and resource limits. */
export function checkSyntax(source: string): SyntaxDiagnostic[] | undefined {
  if (source.length > 16_000) {
    return;
  }
  if (!source.trim()) {
    return [];
  }

  const offsets = [0];
  const lines = [0];
  let offset = 0;
  let points = 0;
  for (const character of source) {
    offset += character.length;
    points++;
    offsets.push(offset);
    if (character === "\n") {
      lines.push(points);
    }
  }

  const diagnostics: SyntaxDiagnostic[] = [];
  function report(line: number, column: number, message: string, token?: Token) {
    if (diagnostics.length >= 20) {
      return;
    }

    const lineStart = lines[line - 1];
    if (lineStart === undefined) {
      return;
    }

    const start = token && token.start >= 0 ? token.start : lineStart + column;
    const end = token && token.type !== Token.EOF ? token.stop + 1 : start + 1;
    const from = offsets[Math.min(points, start)];
    const to = offsets[Math.min(points, end)];
    if (from !== undefined && to !== undefined && from <= to) {
      diagnostics.push({ from, to, severity: "error", message });
    }
  }

  const lexer = new EmbeddedLanguageLexer(new CharStream(source, true));
  lexer.removeErrorListeners();

  lexer.addErrorListener(
    new (class extends ErrorListener<number> {
      override syntaxError(
        _recognizer: Recognizer<number>,
        _symbol: number,
        line: number,
        column: number,
        message: string,
      ) {
        report(line, column, message);
      }
    })(),
  );

  const tokens = new CommonTokenStream(lexer);
  tokens.fill();

  if (diagnostics.length > 0) {
    return diagnostics;
  }

  // Bound browser recursion before invoking the generated parser. This is not semantic validation.
  let count = 0;
  let depth = 0;
  let unary = 0;
  for (const token of tokens.tokens) {
    if (token.channel !== Token.DEFAULT_CHANNEL || token.type === Token.EOF) {
      continue;
    }

    count++;
    const kind = EmbeddedLanguageLexer.symbolicNames[token.type];
    if (kind === "LPAREN" || kind === "LBRACKET" || kind === "LBRACE") {
      depth++;
    } else if (kind === "RPAREN" || kind === "RBRACKET" || kind === "RBRACE") {
      depth = Math.max(0, depth - 1);
    }

    unary = kind === "NOT" || kind === "PLUS" || kind === "MINUS" ? unary + 1 : 0;
    if (count > 4096 || depth > 40 || unary > 40) {
      return;
    }
  }

  const parser = new EmbeddedLanguageParser(tokens);
  parser.buildParseTrees = false;
  parser.removeErrorListeners();

  parser.addErrorListener(
    new (class extends ErrorListener<Token> {
      override syntaxError(
        _recognizer: Recognizer<Token>,
        token: Token,
        line: number,
        column: number,
        message: string,
      ) {
        report(line, column, message, token);
      }
    })(),
  );

  try {
    parser.expressionSource();
  } catch (error) {
    if (!(error instanceof RangeError)) {
      throw error;
    }

    // A browser resource limit must not become a false syntax or semantic verdict.
    return;
  }

  return diagnostics;
}

/** Diagnostics for consumers that do not need to distinguish resource limits. */
export function validateSyntax(source: string): SyntaxDiagnostic[] {
  return checkSyntax(source) ?? [];
}
