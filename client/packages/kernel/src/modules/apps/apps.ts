import { appListEnvelope, type appsContract } from "@taskmigo/protocol";
import type { ContractHandler, HandlerContext } from "#/contract-handler.ts";
import { http } from "#/transport/http/index.ts";

/** The apps the backend lets the signed-in user see. */
export class Apps implements ContractHandler<typeof appsContract> {
  list({ locale }: { locale: string }, { signal }: HandlerContext) {
    return http.get(`/apps?${new URLSearchParams({ locale }).toString()}`, { signal, schema: appListEnvelope });
  }
}
