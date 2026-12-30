import {
  type TraceOptions,
  languageAnalysisEnvelope,
  languageSchemaEnvelope,
  type HandlerInput,
  type languageContract,
} from "@taskmigo/protocol";
import type { ContractHandler, HandlerContext } from "#/contract-handler.ts";
import type { LanguageListener, LocalLanguageWorker } from "#/modules/language/local-language-worker.ts";
import { http } from "#/transport/http/index.ts";

type LanguageContract = typeof languageContract;

/** Entry point for authorized backend analysis and connection-scoped local language sessions. */
export class Language implements ContractHandler<LanguageContract> {
  readonly #local: ReturnType<LocalLanguageWorker["connect"]> | undefined;

  constructor(local?: LocalLanguageWorker, notify?: LanguageListener, options?: TraceOptions) {
    this.#local = local?.connect(notify, options);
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

  disposeLocalSession(input: HandlerInput<LanguageContract["disposeLocalSession"]>): undefined {
    this.#local?.dispose(input.session);
  }

  acknowledge(session: string) {
    this.#local?.acknowledge(session);
  }
  disconnect() {
    this.#local?.close();
  }

  schema(input: HandlerInput<LanguageContract["schema"]>, { signal }: HandlerContext) {
    return http.get(`/language/schema?context=${encodeURIComponent(input.context)}`, {
      signal,
      organizationId: input.organizationId,
      projectId: input.projectId,
      schema: languageSchemaEnvelope,
    });
  }

  analyze(
    { organizationId, projectId, ...input }: HandlerInput<LanguageContract["analyze"]>,
    { signal }: HandlerContext,
  ) {
    return http.postQuery("/language/analyze", {
      signal,
      organizationId,
      projectId,
      schema: languageAnalysisEnvelope,
      body: input,
    });
  }
}
