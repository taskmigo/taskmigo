import { z } from "zod";
import { defineService } from "#/define-service.ts";
import { assignablePage } from "#/contracts/identity.ts";
import { httpResult, offsetPage, resourceEnvelope } from "#/contracts/resource.ts";

export const role = z.object({
  id: z.string().nullish(),
  displayName: z.string().nullish(),
  code: z.string().nullish(),
  description: z.string().nullish(),
});

export const roleListEnvelope = resourceEnvelope(z.array(role));

export const rolesContract = defineService({
  list: { input: assignablePage, output: httpResult(roleListEnvelope) },
});

export const statement = z.object({
  id: z.string().nullish(),
  code: z.string().nullish(),
  description: z.string().nullish(),
  effect: z.string().nullish(),
  scope: z.string().nullish(),
});

export const statementListEnvelope = resourceEnvelope(z.array(statement));

export const statementsContract = defineService({
  list: { input: offsetPage, output: httpResult(statementListEnvelope) },
});
