import { z } from "zod";
import { defineService } from "#/define-service.ts";
import { httpResult, offsetPage, resourceEnvelope } from "#/contracts/resource.ts";
import { accessScope } from "#/contracts/identity.ts";

/** How a person of a directory is related to one of its sources. */
export const relationshipType = z.enum(["MEMBERSHIP", "EMPLOYEE", "CONTRACTOR", "PARTNER", "GUEST", "PROJECT_MEMBER"]);
export type RelationshipType = z.infer<typeof relationshipType>;

/** An Organization that the directory reads. */
const directorySource = z.object({ id: z.string(), key: z.string(), name: z.string(), archived: z.boolean() });

export type DirectorySource = z.infer<typeof directorySource>;

const directoryRelationship = z.object({
  type: relationshipType,
  /** The Project of a membership of a Project. */
  project: directorySource.nullish(),
  /** The Organizations through which it is seen. */
  organizations: z.array(directorySource),
  /** Those of them that the person represents in the Project today. */
  represents: z.array(directorySource),
  /** Whether the Organization of the directory records it itself. */
  direct: z.boolean(),
});

export type DirectoryRelationship = z.infer<typeof directoryRelationship>;

const directoryPerson = z.object({
  userId: z.string(),
  username: z.string(),
  displayName: z.string(),
  direct: z.boolean(),
  relationships: z.array(directoryRelationship),
});

export type DirectoryPerson = z.infer<typeof directoryPerson>;

const directoryProject = z.object({
  id: z.string(),
  key: z.string(),
  name: z.string(),
  archived: z.boolean(),
  organizations: z.array(
    z.object({ organization: directorySource, role: z.enum(["OWNER", "CONTRIBUTOR"]), direct: z.boolean() }),
  ),
});

export type DirectoryProject = z.infer<typeof directoryProject>;

export const directorySourceListEnvelope = resourceEnvelope(z.array(directorySource));
export const directoryPersonListEnvelope = resourceEnvelope(z.array(directoryPerson));
export const directoryProjectListEnvelope = resourceEnvelope(z.array(directoryProject));

const view = { includeDescendants: z.boolean(), accessScope };

const narrowed = offsetPage.extend({
  ...view,
  search: z.string().max(255).optional(),
  sourceOrganizationId: z.string().optional(),
});

export const organizationDirectoryContract = defineService({
  /** The Organizations of which the caller sees something. */
  sources: { input: z.strictObject(view), output: httpResult(directorySourceListEnvelope) },
  people: {
    input: narrowed.extend({ relationship: relationshipType.optional() }),
    output: httpResult(directoryPersonListEnvelope),
  },
  projects: { input: narrowed, output: httpResult(directoryProjectListEnvelope) },
});
