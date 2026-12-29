import { z } from "zod";
import { defineService } from "#/define-service.ts";
import {
  accessCreationEnvelope,
  accessInherited,
  accessMutationEnvelope,
  accessSet,
  assignablePage,
  accessScope,
  resourceId,
  scopedResource,
  sortRule,
} from "#/contracts/identity.ts";
import { httpResult, offsetPage, resourceEnvelope } from "#/contracts/resource.ts";

export const role = z.object({
  id: z.string().nullish(),
  displayName: z.string().nullish(),
  code: z.string().nullish(),
  description: z.string().nullish(),
  /** Installed with the product: it can be read and assigned, but not changed or deleted. */
  managed: z.boolean().nullish(),
  get children() {
    return z.array(role).nullish();
  },
});

export const roleListEnvelope = resourceEnvelope(z.array(role));

const statementReference = z.object({
  id: z.string(),
  code: z.string(),
  description: z.string().nullish(),
  effect: z.string(),
});

export type StatementReference = z.infer<typeof statementReference>;

/** A Role's direct Statements, kept apart from those it only has through the child Roles listed in `via`. */
const statementSet = z.object({
  assigned: z.array(statementReference),
  inherited: z.array(statementReference.extend({ via: accessInherited.shape.via })),
});

export const roleDetailEnvelope = resourceEnvelope(
  role.omit({ children: true }).extend({ roles: accessSet, statements: statementSet }),
);

const roleCreation = z.strictObject({
  accessScope: accessScope.optional(),
  code: z.string().min(1),
  displayName: z.string().min(1),
  description: z.string().optional(),
  roleIds: z.array(resourceId).optional(),
  statementIds: z.array(resourceId).optional(),
});

/** Omitted fields stay as they are, an empty description clears it, and a present list replaces the assignments. */
const roleUpdate = scopedResource.extend({
  displayName: z.string().min(1).optional(),
  description: z.string().optional(),
  roleIds: z.array(resourceId).optional(),
  statementIds: z.array(resourceId).optional(),
});

export const rolesContract = defineService({
  list: { input: assignablePage, output: httpResult(roleListEnvelope) },
  get: { input: scopedResource, output: httpResult(roleDetailEnvelope) },
  create: { input: roleCreation, output: httpResult(accessCreationEnvelope) },
  update: { input: roleUpdate, output: httpResult(accessMutationEnvelope) },
  delete: { input: scopedResource, output: httpResult(accessMutationEnvelope) },
});

/** Where a Statement counts. An Organization or a Project is named by its identity. */
const appliesTo = z.object({
  kind: z.enum(["INSTANCE", "ORGANIZATION", "PROJECT", "EVERY_ORGANIZATION", "EVERY_PROJECT", "EVERYWHERE"]),
  organizationId: z.string().nullish(),
  projectId: z.string().nullish(),
});

export type StatementAppliesTo = z.infer<typeof appliesTo>;

export const statement = z.object({
  id: z.string().nullish(),
  code: z.string().nullish(),
  description: z.string().nullish(),
  effect: z.string().nullish(),
  scope: z.string().nullish(),
  appliesTo: appliesTo.nullish(),
  /** An API for every scope but UI, which targets parts of the user interface. */
  target: z
    .object({
      api: z.object({ method: z.string(), path: z.string() }).nullish(),
      /** `matches` is false when the target names no part anymore. */
      ui: z.object({ resource: z.string(), matches: z.boolean() }).nullish(),
    })
    .nullish(),
});

export const statementListEnvelope = resourceEnvelope(z.array(statement));

const statementCreation = z.strictObject({
  accessScope: accessScope.optional(),
  code: z.string().min(1),
  description: z.string().optional(),
  effect: z.enum(["allow", "deny"]),
  scope: z.enum(["request", "object", "delegation", "ui"]),
  target: z.union([
    z.strictObject({ api: z.strictObject({ method: z.string(), path: z.string() }) }),
    z.strictObject({ ui: z.strictObject({ resource: z.string().max(255) }) }),
  ]),
  policy: z.string(),
});

export const statementCreationEnvelope = resourceEnvelope(z.object({ id: z.string().min(1) }));

export const statementsContract = defineService({
  list: { input: assignablePage, output: httpResult(statementListEnvelope) },
  create: { input: statementCreation, output: httpResult(statementCreationEnvelope) },
});

const attributeType = z.enum(["STRING", "NUMBER", "BOOLEAN", "DATE", "DATETIME", "UUID", "ENUM"]);

const playgroundAttribute = z.object({
  path: z.string(),
  valueType: attributeType,
  nullable: z.boolean(),
  /** Query operator names, such as `EQ`. */
  operators: z.array(z.string()),
  /** Fixed values of a built-in enumeration; custom Fields take theirs from the Ticket Template. */
  values: z.array(z.string()),
});

/** An action that Statements govern, with the attributes an Object condition may read. */
const playgroundOperation = z.object({
  method: z.string(),
  path: z.string(),
  /** Whether a request can name an Organization. `DEFAULT` means the default Organization without one. */
  organization: z.enum(["NONE", "OPTIONAL", "REQUIRED", "DEFAULT"]),
  attributes: z.array(playgroundAttribute),
});

export type PlaygroundAttribute = z.infer<typeof playgroundAttribute>;
export type PlaygroundOperation = z.infer<typeof playgroundOperation>;

export const playgroundOperationsEnvelope = resourceEnvelope(z.object({ operations: z.array(playgroundOperation) }));

const playgroundDraft = z.strictObject({
  effect: z.enum(["allow", "deny"]),
  scope: z.enum(["request", "object", "delegation", "ui"]),
  /** The API that the draft targets; a UI draft has a `resource` instead. */
  method: z.string().max(20).optional(),
  path: z.string().max(2000).optional(),
  resource: z.string().max(255).optional(),
  policy: z.string().max(16_000),
  /** Without Roles the draft applies to every tested User. */
  roleIds: z.array(z.uuid()).max(100).optional(),
  /** Without it the Statement counts in the Instance. */
  appliesTo: z
    .strictObject({
      kind: z.enum(["instance", "organization", "project", "every_organization", "every_project", "everywhere"]),
      organizationId: z.uuid().optional(),
      projectId: z.uuid().optional(),
    })
    .optional(),
});

export type PlaygroundDraft = z.infer<typeof playgroundDraft>;

const playgroundInput = z.strictObject({
  user: z.string().min(1).max(200),
  /** Makes the User a made-up one with these Roles and Groups, by code, instead of a stored User. */
  assumed: z
    .strictObject({
      id: z.uuid(),
      roles: z.array(z.string().min(1)).max(100),
      groups: z.array(z.string().min(1)).max(100),
    })
    .optional(),
  /** The request to test; an input about a part of the user interface has a `resource` instead. */
  method: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE"]).optional(),
  path: z.string().max(2000).startsWith("/").optional(),
  resource: z.string().min(1).max(255).optional(),
  /** What the request sends, for conditions that read `request.body`. */
  body: z.record(z.string(), z.unknown()).optional(),
  object: z.record(z.string(), z.unknown()).optional(),
  /** The Organization in which the request is decided instead of the Instance, and one of its Projects. */
  organizationId: z.uuid().optional(),
  projectId: z.uuid().optional(),
});

export type PlaygroundInput = z.infer<typeof playgroundInput>;

const playgroundDecision = z.object({ allowed: z.boolean(), decidedIn: z.enum(["REQUEST", "OBJECT", "UI"]) });
const grant = z.object({ id: z.string(), name: z.string() });

/** One way a Statement reaches a User. */
const statementSource = z.object({ role: grant.nullish(), inheritedBy: grant.nullish(), groups: z.array(grant) });

export type StatementSource = z.infer<typeof statementSource>;

const playgroundStatementResult = z.object({
  /** Absent for the draft. */
  statementId: z.string().nullish(),
  outcome: z.enum(["ALLOWS", "DENIES", "DOES_NOT_MATCH", "FAILS"]),
  comparesAbsent: z.boolean(),
  error: z.string().nullish(),
  decidesCurrent: z.boolean(),
  decidesWithDraft: z.boolean(),
  sources: z.array(statementSource),
});

const playgroundResult = z.object({
  problems: z.array(
    z.object({
      code: z.enum([
        "USER_NOT_FOUND",
        "USER_NOT_ACTIVE",
        "ROLE_NOT_FOUND",
        "GROUP_NOT_FOUND",
        "OPERATION_NOT_FOUND",
        "OPERATION_NOT_GOVERNED",
        "RESOURCE_NOT_FOUND",
        "ACCESS_SCOPE_REFUSED",
        "OBJECT_NOT_SUPPORTED",
        "ATTRIBUTE_UNKNOWN",
        "ATTRIBUTE_TYPE",
        "ATTRIBUTE_REQUIRED",
      ]),
      attribute: z.string().nullish(),
      expected: attributeType.nullish(),
    }),
  ),
  /** Who the conditions saw. Absent when the input could not be evaluated. */
  principal: z.object({ id: z.string(), username: z.string() }).nullish(),
  current: playgroundDecision.nullish(),
  withDraft: playgroundDecision.nullish(),
  draftReach: z.enum(["EVALUATED", "ROLE_NOT_HELD", "OTHER_ACCESS_SCOPE", "TARGET_MISMATCH"]).nullish(),
  objectEvaluated: z.boolean(),
  statements: z.array(playgroundStatementResult),
});

const playgroundStatement = z.object({
  id: z.string(),
  code: z.string(),
  description: z.string().nullish(),
  effect: z.enum(["ALLOW", "DENY"]),
  scope: z.enum(["REQUEST", "OBJECT", "DELEGATION", "UI"]),
  target: z.object({
    api: z.object({ method: z.string(), path: z.string() }).nullish(),
    ui: z.object({ resource: z.string() }).nullish(),
  }),
  policy: z.string(),
});

export type PlaygroundStatement = z.infer<typeof playgroundStatement>;
export type PlaygroundResult = z.infer<typeof playgroundResult>;
export type PlaygroundStatementResult = z.infer<typeof playgroundStatementResult>;
export type PlaygroundProblem = PlaygroundResult["problems"][number];

/** Results follow the order of the inputs. */
export const playgroundRunEnvelope = resourceEnvelope(
  z.object({
    draftError: z.string().nullish(),
    statements: z.array(playgroundStatement),
    results: z.array(playgroundResult),
  }),
);

export const statementPlaygroundContract = defineService({
  /** Lists the custom Fields only of the given Organization, because each one has its own. */
  operations: {
    input: z.strictObject({ organizationId: z.uuid().optional() }),
    output: httpResult(playgroundOperationsEnvelope),
  },
  /** Read-only: a test stores nothing and changes nobody's access. */
  run: {
    input: z.strictObject({ draft: playgroundDraft.optional(), inputs: z.array(playgroundInput).min(1).max(50) }),
    output: httpResult(playgroundRunEnvelope),
  },
  createStatement: {
    input: z.strictObject({
      code: z.string().min(1),
      description: z.string().optional(),
      statement: playgroundDraft,
    }),
    output: httpResult(statementCreationEnvelope),
  },
});

const aclLogEntry = z.object({
  /** The Request ID. */
  id: z.string(),
  occurredAt: z.string(),
  actorId: z.string(),
  /** Absent once the User was deleted for good. */
  actorUsername: z.string().nullish(),
  actorName: z.string().nullish(),
  method: z.string(),
  path: z.string(),
  status: z.number().int(),
  allowed: z.boolean(),
  /** The last decision that was made: the API call, the data, or the access that the request gives. */
  decidedIn: z.enum(["REQUEST", "OBJECT", "DELEGATION"]),
});

const aclLogHeader = z.object({ name: z.string(), value: z.string() });

/** The input is masked before it is stored. */
const aclLogDetail = z.object({
  entry: aclLogEntry,
  roles: z.array(grant),
  groups: z.array(grant),
  object: z.object({
    state: z.enum(["NONE", "COLLECTION", "FOUND", "MISSING"]),
    id: z.string().nullish(),
    /** Only what a Statement compared. */
    values: z.record(z.string(), z.unknown()),
  }),
  input: z.object({
    url: z.string(),
    requestHeaders: z.array(aclLogHeader),
    cookies: z.string().nullish(),
    body: z.unknown(),
    responseHeaders: z.array(aclLogHeader),
  }),
  statements: z.object({ tookPart: z.number().int(), didNotTakePart: z.number().int(), deciding: z.number().int() }),
});

const aclLogStatement = z.object({
  id: z.string(),
  /** A UI Statement never takes part in a request, so none is here. */
  statement: playgroundStatement.extend({ scope: z.enum(["REQUEST", "OBJECT", "DELEGATION"]) }),
  /** What the Statement said, or why it did not take part. */
  result: z.enum([
    "DENIES",
    "ALLOWS",
    "FAILS",
    "FILTERS",
    "DOES_NOT_MATCH",
    "ALREADY_REFUSED",
    "NO_OBJECT",
    "NO_ACCESS_GIVEN",
    "OTHER_PATH",
    "OTHER_METHOD",
  ]),
  decides: z.boolean(),
  comparesAbsent: z.boolean(),
  error: z.string().nullish(),
  sources: z.array(statementSource),
});

export type AclLogEntry = z.infer<typeof aclLogEntry>;
export type AclLogDetail = z.infer<typeof aclLogDetail>;
export type AclLogStatement = z.infer<typeof aclLogStatement>;

export const aclLogListEnvelope = resourceEnvelope(z.array(aclLogEntry));
export const aclLogDetailEnvelope = resourceEnvelope(aclLogDetail);
export const aclLogStatementsEnvelope = resourceEnvelope(z.array(aclLogStatement));

export const aclLogsContract = defineService({
  list: {
    input: offsetPage.extend({
      basic: z
        .strictObject({
          id: z.string().optional(),
          /** Part of the name or the username. */
          actorName: z.string().optional(),
          method: z.string().optional(),
          path: z.string().optional(),
          allowed: z.enum(["true", "false"]).optional(),
        })
        .optional(),
      expression: z.string().max(16_000).optional(),
      sorts: z.array(sortRule).min(1).optional(),
    }),
    output: httpResult(aclLogListEnvelope),
  },
  get: { input: z.strictObject({ id: z.uuid() }), output: httpResult(aclLogDetailEnvelope) },
  statements: {
    input: offsetPage.extend({
      id: z.uuid(),
      tookPart: z.boolean(),
      basic: z
        .strictObject({
          code: z.string().optional(),
          effect: z.string().optional(),
          result: z.string().optional(),
          scope: z.enum(["REQUEST", "OBJECT", "DELEGATION"]).optional(),
        })
        .optional(),
      sorts: z.array(sortRule).min(1).optional(),
    }),
    output: httpResult(aclLogStatementsEnvelope),
  },
});
