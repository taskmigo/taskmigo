import { z } from "zod";
import { defineService } from "#/define-service.ts";
import { httpResult, offsetPage, resourceEnvelope } from "#/contracts/resource.ts";
import { historyEnvelope } from "#/contracts/history.ts";
import { accessMutationEnvelope, accessScope, resourceId } from "#/contracts/identity.ts";
import { affiliationState } from "#/contracts/organization-people.ts";

const status = z.enum(["ACTIVE", "ARCHIVED"]);

const project = z.object({
  id: z.uuid(),
  organizationId: z.uuid(),
  key: z.string(),
  name: z.string(),
  status,
});

export type Project = z.infer<typeof project>;

const availableProject = z.object({
  id: z.uuid(),
  key: z.string(),
  name: z.string(),
  /** Archived when the Project or its Organization is. */
  status,
  /** Named so that the address can be shown to somebody who cannot open the Organization. */
  organization: z.object({ id: z.uuid(), key: z.string(), name: z.string() }),
});

export type AvailableProject = z.infer<typeof availableProject>;

export const projectListEnvelope = resourceEnvelope(z.array(project));
export const projectEnvelope = resourceEnvelope(project);
export const availableProjectListEnvelope = resourceEnvelope(z.array(availableProject));

/** Projects are managed in their Organization, which the access scope names. */
const inOrganization = z.strictObject({ accessScope });
const projectInput = inOrganization.extend({ id: z.uuid() });
const changed = httpResult(projectEnvelope);

export const projectsContract = defineService({
  /** All Projects of the Organization, for a User who manages them. */
  list: { input: inOrganization, output: httpResult(projectListEnvelope) },
  /** The Projects in which the signed-in User has access, in every Organization. */
  available: { output: httpResult(availableProjectListEnvelope) },
  create: {
    input: inOrganization.extend({
      key: z.string().min(1),
      name: z.string().min(1),
      /** Who has access to it from the start. */
      administratorIds: z.array(z.uuid()).min(1),
    }),
    output: changed,
  },
  rename: { input: projectInput.extend({ name: z.string().min(1) }), output: changed },
  archive: { input: projectInput, output: changed },
  restore: { input: projectInput, output: changed },
  history: { input: offsetPage.extend(projectInput.shape), output: httpResult(historyEnvelope) },
});

const membership = z.object({
  id: z.string(),
  startDate: z.iso.date(),
  /** The last day. Without it, the membership has no end. */
  endDate: z.iso.date().nullish(),
  state: affiliationState,
  version: z.number(),
});

export type ProjectMembership = z.infer<typeof membership>;

const memberSummary = z.object({
  userId: z.string(),
  username: z.string(),
  displayName: z.string(),
  membership: affiliationState.nullish(),
});

export type ProjectMemberSummary = z.infer<typeof memberSummary>;

const member = z.object({
  userId: z.string(),
  username: z.string(),
  displayName: z.string(),
  memberships: z.array(membership),
});

export type ProjectMember = z.infer<typeof member>;

export const projectMemberListEnvelope = resourceEnvelope(z.array(memberSummary));
export const projectMemberEnvelope = resourceEnvelope(member);
export const foundProjectMemberEnvelope = resourceEnvelope(
  z.object({ userId: z.string(), username: z.string(), displayName: z.string() }),
);
export const projectMembershipEnvelope = resourceEnvelope(membership);

const of = z.strictObject({ userId: resourceId, accessScope });
const days = { startDate: z.iso.date(), endDate: z.iso.date().optional() };
const record = of.extend({ recordId: resourceId });

export const projectMembersContract = defineService({
  list: {
    input: offsetPage.extend({ search: z.string().optional(), accessScope }),
    output: httpResult(projectMemberListEnvelope),
  },
  get: { input: of, output: httpResult(projectMemberEnvelope) },
  /** The active person with exactly this username. */
  lookup: {
    input: z.strictObject({ username: z.string().min(1).max(100), accessScope }),
    output: httpResult(foundProjectMemberEnvelope),
  },
  addMembership: { input: of.extend(days), output: httpResult(projectMembershipEnvelope) },
  updateMembership: {
    input: record.extend({ ...days, version: z.number().int().nonnegative() }),
    output: httpResult(projectMembershipEnvelope),
  },
  /** Only a membership that has not started can be removed. */
  removeMembership: { input: record, output: httpResult(accessMutationEnvelope) },
});
