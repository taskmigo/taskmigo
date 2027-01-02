import { z } from "zod";
import { defineService } from "#/define-service.ts";
import { httpResult, offsetPage, resourceEnvelope } from "#/contracts/resource.ts";
import { accessMutationEnvelope, accessReference, accessScope, resourceId } from "#/contracts/identity.ts";

/** How somebody works with an Organization. An employee is internal; the others are external. */
export const engagementType = z.enum(["EMPLOYEE", "CONTRACTOR", "PARTNER", "GUEST"]);
export type EngagementType = z.infer<typeof engagementType>;

/** Where the days of a record lie today. */
export const affiliationState = z.enum(["UPCOMING", "CURRENT", "ENDED"]);
export type AffiliationState = z.infer<typeof affiliationState>;

/** A membership, or an engagement when it has a type. */
const affiliationRecord = z.object({
  id: z.string(),
  engagementType: engagementType.nullish(),
  startDate: z.iso.date(),
  /** The last day. Without it, the record has no end. */
  endDate: z.iso.date().nullish(),
  state: affiliationState,
  version: z.number(),
});

export type AffiliationRecord = z.infer<typeof affiliationRecord>;

/** Present only for a person whom the selected Organization manages. */
const managedAccount = z.object({ status: z.enum(["ACTIVE", "SUSPENDED", "DISABLED"]), emails: z.array(z.string()) });

const personSummary = z.object({
  userId: z.string(),
  username: z.string(),
  displayName: z.string(),
  /** Absent without a membership. */
  membership: affiliationState.nullish(),
  /** The types of the engagements that are current. */
  engagements: z.array(engagementType),
  /** Absent for a viewer who may not list access. */
  groups: z.array(accessReference).nullish(),
  roles: z.array(accessReference).nullish(),
  managedAccount: managedAccount.nullish(),
});

export type OrganizationPersonSummary = z.infer<typeof personSummary>;

const person = z.object({
  userId: z.string(),
  username: z.string(),
  displayName: z.string(),
  memberships: z.array(affiliationRecord),
  engagements: z.array(affiliationRecord),
  managedAccount: managedAccount.nullish(),
});

export type OrganizationPerson = z.infer<typeof person>;

const foundPerson = z.object({ userId: z.string(), username: z.string(), displayName: z.string() });

export const organizationPersonListEnvelope = resourceEnvelope(z.array(personSummary));
export const organizationPersonEnvelope = resourceEnvelope(person);
export const foundPersonEnvelope = resourceEnvelope(foundPerson);
export const affiliationEnvelope = resourceEnvelope(affiliationRecord);

const of = z.strictObject({ userId: resourceId, accessScope });
const days = { startDate: z.iso.date(), endDate: z.iso.date().optional() };
const record = of.extend({ recordId: resourceId });
const change = record.extend({ ...days, version: z.number().int().nonnegative() });
const changed = httpResult(affiliationEnvelope);

export const organizationPeopleContract = defineService({
  list: {
    input: offsetPage.extend({ search: z.string().optional(), accessScope }),
    output: httpResult(organizationPersonListEnvelope),
  },
  get: { input: of, output: httpResult(organizationPersonEnvelope) },
  /** The active person with exactly this username. */
  lookup: {
    input: z.strictObject({ username: z.string().min(1).max(100), accessScope }),
    output: httpResult(foundPersonEnvelope),
  },
  addMembership: { input: of.extend(days), output: changed },
  updateMembership: { input: change, output: changed },
  /** Only a record that has not started can be removed. */
  removeMembership: { input: record, output: httpResult(accessMutationEnvelope) },
  addEngagement: { input: of.extend({ type: engagementType, ...days }), output: changed },
  updateEngagement: { input: change, output: changed },
  removeEngagement: { input: record, output: httpResult(accessMutationEnvelope) },
});
