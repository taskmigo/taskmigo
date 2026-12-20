import { accountSettingsEnvelope, type AccountSettingsChange, type accountSettingsContract } from "@taskmigo/protocol";
import type { ContractHandler, HandlerContext } from "#/contract-handler.ts";
import { http } from "#/transport/http/index.ts";

/** The signed-in user's own settings, read and changed through one BFF resource. */
export class AccountSettings implements ContractHandler<typeof accountSettingsContract> {
  get(_input: Record<string, never>, { signal }: HandlerContext) {
    return http.get("/me/settings", { signal, schema: accountSettingsEnvelope });
  }

  change(input: AccountSettingsChange, { signal }: HandlerContext) {
    return http.patch("/me/settings", { signal, schema: accountSettingsEnvelope, body: input });
  }
}
