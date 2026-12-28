import { z } from "zod";
import { defineService } from "#/define-service.ts";
import { httpResult, offsetPage, resourceEnvelope } from "#/contracts/resource.ts";
import { historyEnvelope } from "#/contracts/history.ts";

/** Owns all work for which no other Organization is selected. */
export const defaultOrganizationId = "00000000-0000-5000-8000-000000000001";

const organization = z.object({
  id: z.uuid(),
  key: z.string(),
  name: z.string(),
  /** The Organization directly above; a root has none. */
  parentId: z.uuid().nullish(),
  status: z.enum(["ACTIVE", "ARCHIVED"]),
});

export type Organization = z.infer<typeof organization>;

export const organizationListEnvelope = resourceEnvelope(z.array(organization));
export const organizationEnvelope = resourceEnvelope(organization);

const organizationInput = z.strictObject({ id: z.uuid() });
const changed = httpResult(organizationEnvelope);

export const organizationsContract = defineService({
  /** All Organizations of the Instance, for a User who manages them. */
  list: { output: httpResult(organizationListEnvelope) },
  /** The Organizations in which the signed-in User has access. A parent is named only when it is one of them. */
  available: { output: httpResult(organizationListEnvelope) },
  create: {
    input: z.strictObject({
      key: z.string().min(1),
      name: z.string().min(1),
      parentId: z.uuid().optional(),
      /** Who has access to it from the start. */
      administratorIds: z.array(z.uuid()).min(1),
    }),
    output: changed,
  },
  rename: { input: organizationInput.extend({ name: z.string().min(1) }), output: changed },
  /** Moves the Organization with everything below it; `null` makes it a root. */
  move: { input: organizationInput.extend({ parentId: z.uuid().nullable() }), output: changed },
  archive: { input: organizationInput, output: changed },
  restore: { input: organizationInput, output: changed },
  history: { input: offsetPage.extend(organizationInput.shape), output: httpResult(historyEnvelope) },
});
