import { z } from "zod";
import { defineService } from "#/define-service.ts";
import { httpResult, organizationScope, resourceEnvelope } from "#/contracts/resource.ts";

const uiResource = z.object({
  id: z.string(),
  label: z.string(),
  context: z.enum(["instance", "organization"]),
});

export type UIResourceItem = z.infer<typeof uiResource>;

export const uiAccessEnvelope = resourceEnvelope(
  z.object({
    /** Differs from the version that the client was built with when either of them is newer. */
    manifestVersion: z.string(),
    /** The protected parts that the signed-in User may see; anything else is hidden. */
    allowed: z.array(z.string()),
  }),
);

export const uiResourceListEnvelope = resourceEnvelope(
  z.object({ manifestVersion: z.string(), resources: z.array(uiResource), families: z.array(uiResource) }),
);

/** Without an Organization, the answer is about the Instance. */
export const uiAccessContract = defineService({
  get: { input: organizationScope, output: httpResult(uiAccessEnvelope) },
  resources: { input: organizationScope, output: httpResult(uiResourceListEnvelope) },
});
