import { Lexer } from "antlr4";

/** Typed boundary for the unmodified ANTLR JavaScript target output. */
export default class EmbeddedLanguageLexer extends Lexer {
  static readonly symbolicNames: readonly (string | null)[];
}
