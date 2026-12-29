import { z } from "zod";
import { defineService } from "#/define-service.ts";
import { httpResult, resourceEnvelope } from "#/contracts/resource.ts";

export const workspaceDestination = z.enum([
  "tickets",
  "organizations",
  "users",
  "groups",
  "ticketTypes",
  "ticketFields",
  "roles",
  "statements",
  "grants",
  "configuration",
  "aclLogs",
  "audit",
]);

export type WorkspaceDestination = z.infer<typeof workspaceDestination>;

// A navigation probe needs only the authorized HTTP outcome, not resource data.
export const workspaceProbeEnvelope = resourceEnvelope(z.unknown()).transform(() => true as const);

export const workspaceContract = defineService({
  canRead: {
    /** Without an Organization, the destination is that of the Instance, and work is that of the default Organization. */
    input: z.strictObject({ destination: workspaceDestination, organizationId: z.uuid().optional() }),
    output: httpResult(z.literal(true)),
  },
});
