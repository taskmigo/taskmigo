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
/** A Group or Role the person is assigned directly. */
export const accessReference = z.object({
  id: z.string(),
  code: z.string(),
  displayName: z.string(),
  /** The assignment can never be removed, as with the Group every person belongs to. */
  mandatory: z.boolean().nullish(),
});
export type AccessReference = z.infer<typeof accessReference>;

/** A Group or Role the person only has through every directly assigned Group or Role listed in `via`. */
export const accessInherited = accessReference.extend({
  via: z.array(z.object({ kind: z.enum(["GROUP", "ROLE"]), id: z.string(), displayName: z.string() })),
});
export type AccessInherited = z.infer<typeof accessInherited>;

/** Direct assignments, kept apart from what is only inherited. */
export const accessSet = z.object({
  assigned: z.array(accessReference),
  inherited: z.array(accessInherited),
});
export type AccessSet = z.infer<typeof accessSet>;

/** The Organization that is responsible for an account. It gives nobody any access. */
export const managingOrganization = z.object({
  id: z.string(),
  key: z.string(),
  name: z.string(),
  archived: z.boolean(),
});
export type ManagingOrganization = z.infer<typeof managingOrganization>;

export const userDetailEnvelope = resourceEnvelope(
  user.extend({
    groups: accessSet.nullish(),
    roles: accessSet.nullish(),
    /** Absent while the Instance manages the account. */
    managingOrganization: managingOrganization.nullish(),
  }),
);

/** Display fields only: the server never sends effect, condition, target or provenance. */
export const effectiveStatement = z.object({
  code: z.string(),
  description: z.string().nullish(),
});

export const effectiveStatementsEnvelope = resourceEnvelope(z.object({ statements: z.array(effectiveStatement) }));
export const userCreationEnvelope = resourceEnvelope(z.object({ id: z.string().min(1) }));
/** Deletion answers with an envelope that carries no data. */
export const userDeletionEnvelope = z.object({ success: z.literal(true) }).loose();
/** An update answers with an envelope that carries no data; the page reads the person again. */
export const userUpdateEnvelope = z.object({ success: z.literal(true) }).loose();

export const sortRule = z.strictObject({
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
      /** The id of the managing Organization. */
      managedBy: z.string().optional(),
    })
    .optional(),
  expression: z.string().max(16_000).optional(),
  sorts: z.array(sortRule).min(1).optional(),
});

export const resourceId = z.uuid();

/** The Organization whose access rules an operation concerns, or one of its Projects. Without it, it is the Instance. */
export const accessScope = z.strictObject({ organizationId: resourceId, projectId: resourceId.optional() });

export type AccessScope = z.infer<typeof accessScope>;

const inAccessScope = z.strictObject({ accessScope: accessScope.optional() });

/** One Group or Role of the chosen access scope. */
export const scopedResource = inAccessScope.extend({ id: resourceId });

const userCreation = z.strictObject({
  username: z.string().min(1),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  emails: z.array(z.string().min(1)).optional(),
  roleIds: z.array(resourceId).optional(),
  groupIds: z.array(resourceId).optional(),
});

/** Omitted fields stay as they are; a present Group or Role list replaces the person's direct assignments. */
const userUpdate = z.strictObject({
  id: resourceId,
  firstName: z.string().min(1).optional(),
  lastName: z.string().min(1).optional(),
  emails: z.array(z.string().min(1)).optional(),
  roleIds: z.array(resourceId).optional(),
  groupIds: z.array(resourceId).optional(),
});

export const usersContract = defineService({
  list: { input: userListInput, output: httpResult(userListEnvelope) },
  get: { input: z.strictObject({ id: resourceId }), output: httpResult(userDetailEnvelope) },
  effectiveStatements: {
    input: z.strictObject({ id: resourceId }),
    output: httpResult(effectiveStatementsEnvelope),
  },
  create: { input: userCreation, output: httpResult(userCreationEnvelope) },
  update: { input: userUpdate, output: httpResult(userUpdateEnvelope) },
  passwordPermission: { input: z.strictObject({ id: resourceId }), output: httpResult(userUpdateEnvelope) },
  setPassword: {
    input: z.strictObject({
      id: resourceId,
      password: z.string(),
      changeRequired: z.boolean(),
    }),
    output: httpResult(userUpdateEnvelope),
  },
  /** `null` stands for the Instance. The expected value is the one that was read. */
  setManagingOrganization: {
    input: z.strictObject({
      id: resourceId,
      organizationId: resourceId.nullable(),
      expectedOrganizationId: resourceId.nullable(),
    }),
    output: httpResult(userUpdateEnvelope),
  },
  delete: { input: z.strictObject({ id: resourceId }), output: httpResult(userDeletionEnvelope) },
});

/** Pick-list query shared by the Group, Role and Statement pickers. */
export const assignablePage = offsetPage.extend({ search: z.string().optional(), accessScope: accessScope.optional() });

export const group = z.object({
  id: z.string().nullish(),
  displayName: z.string().nullish(),
  code: z.string().nullish(),
  description: z.string().nullish(),
  /** Installed with the product: it can be read and assigned, but not changed or deleted. */
  managed: z.boolean().nullish(),
  /** Every person belongs to this Group. */
  mandatory: z.boolean().nullish(),
  get children() {
    return z.array(group).nullish();
  },
});

export const groupListEnvelope = resourceEnvelope(z.array(group));

/** The Group itself, its child Groups and its Roles; children are described by `groups` instead of nested. */
export const groupDetailEnvelope = resourceEnvelope(
  group.omit({ children: true }).extend({ groups: accessSet, roles: accessSet }),
);

export const accessCreationEnvelope = resourceEnvelope(z.object({ id: z.string().min(1) }));
/** An update or deletion answers with an envelope that carries no data. */
export const accessMutationEnvelope = z.object({ success: z.literal(true) }).loose();

const groupCreation = inAccessScope.extend({
  code: z.string().min(1),
  displayName: z.string().min(1),
  description: z.string().optional(),
  groupIds: z.array(resourceId).optional(),
  roleIds: z.array(resourceId).optional(),
});

/** Omitted fields stay as they are, an empty description clears it, and a present list replaces the assignments. */
const groupUpdate = scopedResource.extend({
  displayName: z.string().min(1).optional(),
  description: z.string().optional(),
  groupIds: z.array(resourceId).optional(),
  roleIds: z.array(resourceId).optional(),
});

export const groupsContract = defineService({
  list: {
    input: assignablePage.extend({ managed: z.boolean().optional() }),
    output: httpResult(groupListEnvelope),
  },
  get: { input: scopedResource, output: httpResult(groupDetailEnvelope) },
  create: { input: groupCreation, output: httpResult(accessCreationEnvelope) },
  update: { input: groupUpdate, output: httpResult(accessMutationEnvelope) },
  delete: { input: scopedResource, output: httpResult(accessMutationEnvelope) },
});

/** What a person has in one Organization or Project. In the Instance, that belongs to the person. */
export const grantsDetailEnvelope = resourceEnvelope(
  z.object({ userId: z.string(), groups: accessSet, roles: accessSet }),
);

/** A person with the Groups and Roles assigned to them directly in one Organization or Project. */
const grantHolder = z.object({
  userId: z.string(),
  username: z.string(),
  displayName: z.string(),
  groups: z.array(accessReference),
  roles: z.array(accessReference),
});

export type GrantHolder = z.infer<typeof grantHolder>;

export const grantHolderListEnvelope = resourceEnvelope(z.array(grantHolder));

const grantsSelection = z.strictObject({ userId: resourceId, accessScope });

export const grantsContract = defineService({
  /** Everybody who has something there directly, or only the given person. */
  list: {
    input: offsetPage.extend({ search: z.string().optional(), userId: resourceId.optional(), accessScope }),
    output: httpResult(grantHolderListEnvelope),
  },
  get: { input: grantsSelection, output: httpResult(grantsDetailEnvelope) },
  /** Omitted lists stay as they are; a present one replaces the direct assignments there. */
  update: {
    input: grantsSelection.extend({
      roleIds: z.array(resourceId).optional(),
      groupIds: z.array(resourceId).optional(),
    }),
    output: httpResult(accessMutationEnvelope),
  },
});
