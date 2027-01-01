import {
  emailConfigurationEnvelope,
  emailServerEnvelope,
  emailTestEnvelope,
  emailTestStatusEnvelope,
  type emailContract,
  type EmailServerInput,
} from "@taskmigo/protocol";
import type { ContractHandler, HandlerContext } from "#/contract-handler.ts";
import { http } from "#/transport/http/index.ts";

/** The mail server of the Instance and its test email, through the BFF. */
export class Email implements ContractHandler<typeof emailContract> {
  get(_input: Record<string, never>, { signal }: HandlerContext) {
    return http.get("/email/configuration", { signal, schema: emailConfigurationEnvelope });
  }

  save(input: EmailServerInput, { signal }: HandlerContext) {
    return http.put("/email/configuration", { signal, schema: emailServerEnvelope, body: input });
  }

  remove(input: { version: number }, { signal }: HandlerContext) {
    return http.delete(`/email/configuration?version=${input.version}`, { signal, schema: emailServerEnvelope });
  }

  getTest(_input: Record<string, never>, { signal }: HandlerContext) {
    return http.get("/email/test", { signal, schema: emailTestStatusEnvelope });
  }

  sendTest(input: { version: number; recipientEmail: string; language: string }, { signal }: HandlerContext) {
    return http.post("/email/test", { signal, schema: emailTestEnvelope, body: input });
  }
}
