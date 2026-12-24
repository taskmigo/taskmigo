import { z } from "zod";
import { defineService } from "#/define-service.ts";
import { httpResult, resourceEnvelope } from "#/contracts/resource.ts";

// Codes stay open so that a client ignores an app it does not know yet.
export const appListEnvelope = resourceEnvelope(z.array(z.object({ code: z.string() })));

export const appsContract = defineService({
  list: { output: httpResult(appListEnvelope) },
});
