import { z } from "zod";
import { defineService } from "#/define-service.ts";
import { httpResult, offsetPage, resourceEnvelope } from "#/contracts/resource.ts";
import { historyEnvelope } from "#/contracts/history.ts";
import { accessMutationEnvelope, accessScope, resourceId } from "#/contracts/identity.ts";
import { affiliationState } from "#/contracts/organization-people.ts";

const status = z.enum(["ACTIVE", "ARCHIVED"]);

const role = z.enum(["OWNER", "CONTRIBUTOR"]);

export type ProjectRole = z.infer<typeof role>;

const participant = z.object({
  id: z.uuid(),
  key: z.string(),
  name: z.string(),
  role,
  archived: z.boolean(),
});

export type ProjectOrganization = z.infer<typeof participant>;

const project = z.object({
  id: z.uuid(),
  /** The Organization that was asked. */
  organizationId: z.uuid(),
  key: z.string(),
  name: z.string(),
  status,
  /** How that Organization takes part. */
  role,
  /** Every Organization that takes part. */
  organizations: z.array(participant),
});

export type Project = z.infer<typeof project>;

const availableProject = z.object({
  id: z.uuid(),
  key: z.string(),
  name: z.string(),
  /** Archived when the Project or every Organization that owns it is. */
  status,
  /** Named so that the address can be shown to somebody who cannot open the Organization. */
  organization: z.object({ id: z.uuid(), key: z.string(), name: z.string() }),
});

export type AvailableProject = z.infer<typeof availableProject>;

const sentInvitation = z.object({
  id: z.uuid(),
  organizationId: z.uuid(),
  organizationKey: z.string(),
  organizationName: z.string(),
  role,
});

export type SentProjectInvitation = z.infer<typeof sentInvitation>;

const receivedInvitation = z.object({
  id: z.uuid(),
  role,
  project: z.object({ id: z.uuid(), key: z.string(), name: z.string() }),
  owners: z.array(participant),
});

export type ReceivedProjectInvitation = z.infer<typeof receivedInvitation>;

export const projectOrganizationsEnvelope = resourceEnvelope(
  z.object({ organizations: z.array(participant), invitations: z.array(sentInvitation) }),
);
export const projectInvitationListEnvelope = resourceEnvelope(z.array(receivedInvitation));
export const projectListEnvelope = resourceEnvelope(z.array(project));
export const projectEnvelope = resourceEnvelope(project);
export const availableProjectListEnvelope = resourceEnvelope(z.array(availableProject));

/** Projects are managed in their Organization, which the access scope names. */
const inOrganization = z.strictObject({ accessScope });
const projectInput = inOrganization.extend({ id: z.uuid() });
const changed = httpResult(projectEnvelope);
const participation = httpResult(projectOrganizationsEnvelope);
const invitationInput = inOrganization.extend({ invitationId: z.uuid() });
const done = httpResult(accessMutationEnvelope);

export const projectsContract = defineService({
  /** All Projects of the Organization, for a User who manages them. */
  list: { input: inOrganization, output: httpResult(projectListEnvelope) },
  /** The Projects in which the signed-in User has access, in every Organization. */
  available: { output: httpResult(availableProjectListEnvelope) },
  /**
   * The Project at one address, if the signed-in User has access in it. A shared Project is listed once per Organization
   * that the User can open, and its address also works below its other Organizations.
   */
  availableAt: {
    input: z.strictObject({ organizationKey: z.string().min(1), projectKey: z.string().min(1) }),
    output: httpResult(availableProjectListEnvelope),
  },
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
  /** The Organizations that take part and, for an owner, the open invitations. */
  organizations: { input: projectInput, output: participation },
  invite: { input: projectInput.extend({ organizationKey: z.string().min(1), role }), output: participation },
  withdrawInvitation: { input: projectInput.extend({ invitationId: z.uuid() }), output: participation },
  becomeContributor: { input: projectInput, output: participation },
  /** Ends the participation of the asked Organization, or of a contributor. */
  endParticipation: { input: projectInput.extend({ endedOrganizationId: z.uuid() }), output: done },
  /** The open invitations of the Organization. */
  invitations: { input: inOrganization, output: httpResult(projectInvitationListEnvelope) },
  acceptInvitation: { input: invitationInput, output: done },
  declineInvitation: { input: invitationInput, output: done },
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
  /** The Organizations that the member represents today. */
  represents: z.array(z.object({ id: z.string(), key: z.string(), name: z.string() })),
});

export type ProjectMemberSummary = z.infer<typeof memberSummary>;

/** On whose behalf a member works, for some days. The end date is the last day. */
const representation = z.object({
  id: z.string(),
  /** The membership that it belongs to; its days stay within that membership. */
  membershipId: z.string(),
  organizationId: z.string(),
  startDate: z.iso.date(),
  endDate: z.iso.date().nullish(),
  state: affiliationState,
  version: z.number().int(),
});

export type ProjectRepresentation = z.infer<typeof representation>;

const memberOrganization = z.object({
  id: z.string(),
  key: z.string(),
  name: z.string(),
  participating: z.boolean(),
  archived: z.boolean(),
});

export type ProjectMemberOrganization = z.infer<typeof memberOrganization>;

const member = z.object({
  userId: z.string(),
  username: z.string(),
  displayName: z.string(),
  memberships: z.array(membership),
  representations: z.array(representation),
  /** The Organizations of the Project, and those that a representation names. */
  organizations: z.array(memberOrganization),
});

export type ProjectMember = z.infer<typeof member>;

export const projectMemberListEnvelope = resourceEnvelope(z.array(memberSummary));
export const projectMemberEnvelope = resourceEnvelope(member);
export const foundProjectMemberEnvelope = resourceEnvelope(
  z.object({ userId: z.string(), username: z.string(), displayName: z.string() }),
);
export const projectMembershipEnvelope = resourceEnvelope(membership);
export const projectRepresentationEnvelope = resourceEnvelope(representation);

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
  /** Only an Organization that takes part in the Project and is not archived can be represented. */
  addRepresentation: {
    input: of.extend({ ...days, organizationId: resourceId }),
    output: httpResult(projectRepresentationEnvelope),
  },
  updateRepresentation: {
    input: record.extend({ ...days, version: z.number().int().nonnegative() }),
    output: httpResult(projectRepresentationEnvelope),
  },
  /** Only a representation that has not started can be removed. */
  removeRepresentation: { input: record, output: httpResult(accessMutationEnvelope) },
});
