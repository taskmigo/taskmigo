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

export const configurationContract = defineService({
  get: { output: httpResult(configurationEnvelope) },
});
