import {
  userAuditLogListEnvelope,
  type OffsetPage,
  type auditContract,
  configurationEnvelope,
  commentRetentionEnvelope,
  type configurationContract,
} from "@taskmigo/protocol";
import type { ContractHandler, HandlerContext } from "#/contract-handler.ts";
import { http } from "#/transport/http/index.ts";
import { pageQuery } from "#/modules/page-query.ts";

/** Existing authorized audit/user/logs read operations. */
export class Audit implements ContractHandler<typeof auditContract> {
  listUserLogs(input: OffsetPage, { signal }: HandlerContext) {
    return http.get(`/audit/user/logs?${pageQuery(input)}`, { signal, schema: userAuditLogListEnvelope });
  }
}

/** Read the existing workspace configuration through the BFF. */
export class Configuration implements ContractHandler<typeof configurationContract> {
  get(_input: Record<string, never>, { signal }: HandlerContext) {
    return http.get("/configuration", { signal, schema: configurationEnvelope });
  }

  getCommentRetention(_input: Record<string, never>, { signal }: HandlerContext) {
    return http.get("/configuration/comment-retention", { signal, schema: commentRetentionEnvelope });
  }

  changeCommentRetention(input: { days: number }, { signal }: HandlerContext) {
    return http.patch("/configuration/comment-retention", { signal, schema: commentRetentionEnvelope, body: input });
  }
}
