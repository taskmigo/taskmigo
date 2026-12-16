import { Parser, ParserRuleContext } from "antlr4";

/** Typed boundary for the unmodified ANTLR JavaScript target output. */
export default class EmbeddedLanguageParser extends Parser {
  expressionSource(): ParserRuleContext;
}
