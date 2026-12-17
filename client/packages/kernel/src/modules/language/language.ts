import {
  languageAnalysisEnvelope,
  languageSchemaEnvelope,
  type HandlerInput,
  type languageContract,
} from "@taskmigo/protocol";
import type { ContractHandler, HandlerContext } from "#/contract-handler.ts";
import type { LocalLanguageWorker } from "#/modules/language/local-language-worker.ts";
import { http } from "#/transport/http/index.ts";

type LanguageContract = typeof languageContract;

/** Entry point for authorized backend analysis and connection-scoped local language sessions. */
export class Language implements ContractHandler<LanguageContract> {
  readonly #local: ReturnType<LocalLanguageWorker["connect"]> | undefined;

  constructor(local?: LocalLanguageWorker) {
    this.#local = local?.connect();
  }

  #requiredLocal() {
    if (!this.#local) {
      throw new Error("Local language Worker is unavailable");
    }

    return this.#local;
  }

  async openLocalSession(_input: unknown, { signal }: HandlerContext) {
    return { session: await this.#requiredLocal().open(signal) };
  }

  sendLocalMessage(input: HandlerInput<LanguageContract["sendLocalMessage"]>): undefined {
    this.#requiredLocal().session(input.session).send(input.message);
  }

  receiveLocalMessage(input: HandlerInput<LanguageContract["receiveLocalMessage"]>, { signal }: HandlerContext) {
    return this.#local?.session(input.session).receive(signal);
  }

  disposeLocalSession(input: HandlerInput<LanguageContract["disposeLocalSession"]>): undefined {
    this.#local?.dispose(input.session);
  }

  disconnect() {
    this.#local?.close();
  }

  schema(input: HandlerInput<LanguageContract["schema"]>, { signal }: HandlerContext) {
    return http.get(`/language/schema?context=${encodeURIComponent(input.context)}`, {
      signal,
      schema: languageSchemaEnvelope,
    });
  }

  analyze(input: HandlerInput<LanguageContract["analyze"]>, { signal }: HandlerContext) {
    return http.postQuery("/language/analyze", { signal, schema: languageAnalysisEnvelope, body: input });
  }
}
