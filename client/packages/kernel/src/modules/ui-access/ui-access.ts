import { uiAccessEnvelope, uiResourceListEnvelope, type HandlerInput, type uiAccessContract } from "@taskmigo/protocol";
import type { ContractHandler, HandlerContext } from "#/contract-handler.ts";
import { inAccessScope } from "#/modules/page-query.ts";
import { http } from "#/transport/http/index.ts";

type Contract = typeof uiAccessContract;

/** Asks which protected parts of the user interface may be shown. It interprets no access rule itself. */
export class UIAccess implements ContractHandler<Contract> {
  get({ organizationId, projectId }: HandlerInput<Contract["get"]>, { signal }: HandlerContext) {
    const selection = organizationId ? { organizationId, ...(projectId && { projectId }) } : undefined;

    return http.get(inAccessScope("/ui-access", selection), {
      signal,
      schema: uiAccessEnvelope,
    });
  }

  resources({ organizationId }: HandlerInput<Contract["resources"]>, { signal }: HandlerContext) {
    return http.get(inAccessScope("/ui-resources", organizationId ? { organizationId } : undefined), {
      signal,
      schema: uiResourceListEnvelope,
    });
  }
}
