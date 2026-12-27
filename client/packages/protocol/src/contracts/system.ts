import { z } from "zod";
import { defineService } from "#/define-service.ts";
import { httpResult, offsetPage, resourceEnvelope } from "#/contracts/resource.ts";

export const userAuditLog = z.object({
  id: z.string().nullish(),
  occurredAt: z.string().nullish(),
  entityId: z.string().nullish(),
  operation: z.string().nullish(),
});

export const userAuditLogListEnvelope = resourceEnvelope(z.array(userAuditLog));

export const auditContract = defineService({
  listUserLogs: { input: offsetPage, output: httpResult(userAuditLogListEnvelope) },
});

export const configuration = z.object({ retention: z.object({ user: z.string() }) });
export const configurationEnvelope = resourceEnvelope(configuration);

export const commentRetention = z.object({ days: z.number().int() });
export const commentRetentionEnvelope = resourceEnvelope(commentRetention);

export const configurationContract = defineService({
  get: { output: httpResult(configurationEnvelope) },
  getCommentRetention: { output: httpResult(commentRetentionEnvelope) },
  changeCommentRetention: {
    input: z.strictObject({ days: z.number().int().min(1).max(3650) }),
    output: httpResult(commentRetentionEnvelope),
  },
});
