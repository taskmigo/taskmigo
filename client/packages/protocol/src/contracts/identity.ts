import { z } from "zod";
import { defineService } from "#/define-service.ts";
import { httpResult, offsetPage, resourceEnvelope } from "#/contracts/resource.ts";

export const user = z.object({
  id: z.string().nullish(),
  displayName: z.string().nullish(),
  username: z.string().nullish(),
  firstName: z.string().nullish(),
  lastName: z.string().nullish(),
  emails: z.array(z.string()).nullish(),
  status: z.string().nullish(),
  retainedAt: z.string().nullish(),
});

export const userListEnvelope = resourceEnvelope(z.array(user));
export const userCreationEnvelope = resourceEnvelope(z.object({ id: z.string().min(1) }));
/** Deletion answers with an envelope that carries no data. */
export const userDeletionEnvelope = z.object({ success: z.literal(true) }).loose();

const sortRule = z.strictObject({
  field: z.string().min(1).max(200),
  direction: z.enum(["asc", "desc"]),
});

export type SortRule = z.infer<typeof sortRule>;

const userListInput = offsetPage.extend({
  basic: z
    .strictObject({
      firstName: z.string().optional(),
      lastName: z.string().optional(),
      username: z.string().optional(),
      status: z.string().optional(),
    })
    .optional(),
  expression: z.string().max(16_000).optional(),
  sorts: z.array(sortRule).min(1).optional(),
});

const resourceId = z.uuid();

const userCreation = z.strictObject({
  username: z.string().min(1),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  emails: z.array(z.string().min(1)).optional(),
  roleIds: z.array(resourceId).optional(),
  groupIds: z.array(resourceId).optional(),
});

export const usersContract = defineService({
  list: { input: userListInput, output: httpResult(userListEnvelope) },
  create: { input: userCreation, output: httpResult(userCreationEnvelope) },
  delete: { input: z.strictObject({ id: resourceId }), output: httpResult(userDeletionEnvelope) },
});

/** Pick-list query shared by Group and Role pickers. */
export const assignablePage = offsetPage.extend({ search: z.string().optional() });

export const group = z.object({
  id: z.string().nullish(),
  displayName: z.string().nullish(),
  code: z.string().nullish(),
  description: z.string().nullish(),
});

export const groupListEnvelope = resourceEnvelope(z.array(group));

export const groupsContract = defineService({
  list: { input: assignablePage, output: httpResult(groupListEnvelope) },
});
