import { z } from "zod";
import { defineService } from "#/define-service.ts";
import { httpResult, resourceEnvelope } from "#/contracts/resource.ts";

export const workspaceDestination = z.enum([
  "tickets",
  "users",
  "groups",
  "ticketTypes",
  "ticketFields",
  "roles",
  "statements",
  "configuration",
  "aclLogs",
  "audit",
]);

export type WorkspaceDestination = z.infer<typeof workspaceDestination>;

// A navigation probe needs only the authorized HTTP outcome, not resource data.
export const workspaceProbeEnvelope = resourceEnvelope(z.unknown()).transform(() => true as const);

export const workspaceContract = defineService({
  canRead: {
    input: z.strictObject({ destination: workspaceDestination }),
    output: httpResult(z.literal(true)),
  },
});
