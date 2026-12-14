import { z } from "zod";
import { defineService } from "#/define-service.ts";
import { httpResult, offsetPage, resourceEnvelope } from "#/contracts/resource.ts";

export const user = z.object({
  id: z.string().nullish(),
  displayName: z.string().nullish(),
  username: z.string().nullish(),
  status: z.string().nullish(),
});

export const userListEnvelope = resourceEnvelope(z.array(user));

export const usersContract = defineService({
  list: { input: offsetPage, output: httpResult(userListEnvelope) },
});

export const group = z.object({
  id: z.string().nullish(),
  displayName: z.string().nullish(),
  code: z.string().nullish(),
  description: z.string().nullish(),
});

export const groupListEnvelope = resourceEnvelope(z.array(group));

export const groupsContract = defineService({
  list: { input: offsetPage, output: httpResult(groupListEnvelope) },
});
