import { languageAnalysisEnvelope, type HandlerInput, type languageContract } from "@taskmigo/protocol";
import type { ContractHandler, HandlerContext } from "#/contract-handler.ts";
import { http } from "#/transport/http/index.ts";

type LanguageContract = typeof languageContract;

/** Server-owned language assistance for public query contexts. */
export class Language implements ContractHandler<LanguageContract> {
  analyze(input: HandlerInput<LanguageContract["analyze"]>, { signal }: HandlerContext) {
    return http.postQuery("/language/analyze", { signal, schema: languageAnalysisEnvelope, body: input });
  }
}
