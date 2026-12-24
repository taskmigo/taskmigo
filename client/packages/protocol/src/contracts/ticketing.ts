import { z } from "zod";
import { defineService } from "#/define-service.ts";
import { enumOption, fieldDataType, labelInput, localizedLabels } from "#/contracts/ticket-fields.ts";
import { httpResult, offsetPage, resourceEnvelope } from "#/contracts/resource.ts";

export const ticket = z.object({
  id: z.string(),
  ticketTypeId: z.string(),
  title: z.string(),
  status: z.string(),
  updatedAt: z.iso.datetime({ offset: true }),
  customFields: z.record(z.string(), z.unknown()).optional(),
});

export const templateField = z.object({
  key: z.string(),
  labels: localizedLabels,
  dataType: fieldDataType,
  required: z.boolean(),
  constraints: z.record(z.string(), z.unknown()).optional(),
});

const appearanceString = z
  .unknown()
  .transform((value) => (typeof value === "string" ? value : undefined))
  .optional();

export const ticketType = z.object({
  id: z.string(),
  name: z.string(),
  status: z.string(),
  color: appearanceString,
  icon: appearanceString,
  currentTemplate: z.object({ id: z.string(), fields: z.array(templateField) }).nullish(),
});

export type Ticket = z.infer<typeof ticket>;
export type TicketType = z.infer<typeof ticketType>;

export const typeStatus = z.enum(["ACTIVE", "RETIRED"]);

export const managedTicketType = ticketType.extend({
  key: z.string(),
  status: typeStatus,
  currentTemplate: z.object({ id: z.string(), fields: z.array(templateField) }),
});

export type ManagedTicketType = z.infer<typeof managedTicketType>;
export type TypeStatus = z.infer<typeof typeStatus>;

export const ticketDetail = z
  .object({
    ticket: ticket.extend({
      templateVersionId: z.string(),
      createdBy: z.string().optional(),
      createdAt: z.string().optional(),
    }),
    template: z.object({ id: z.string(), version: z.number().int().optional(), fields: z.array(templateField) }),
  })
  .refine(({ ticket, template }) => ticket.templateVersionId === template.id);

const resourceId = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9_-]+$/);

/** An array holds the option keys of a Multiple ENUM field. */
const fieldValue = z.union([z.string(), z.number(), z.boolean(), z.array(z.string()), z.null()]);
const customFields = z.record(z.string(), fieldValue);

export const ticketSort = z.enum(["-updatedAt", "updatedAt", "title"]);

export type TicketSort = z.infer<typeof ticketSort>;

const queryFieldKey = z.string().min(1).max(200);

const ticketSortRule = z.strictObject({
  field: queryFieldKey,
  direction: z.enum(["asc", "desc"]),
});

export type TicketSortRule = z.infer<typeof ticketSortRule>;

const ticketListInput = offsetPage
  .extend({
    search: z.string().optional(),
    status: z.string().optional(),
    ticketTypeId: resourceId.optional(),
    sortBy: ticketSort.optional(),
    expression: z.string().max(16_000).optional(),
    sorts: z.array(ticketSortRule).min(1).optional(),
  })
  .refine(
    ({ sortBy, sorts }) => !sorts || (!sortBy && new Set(sorts.map((rule) => rule.field)).size === sorts.length),
    { error: "Provide one sort mode without duplicate fields." },
  );

const ticketCreation = z.strictObject({
  ticketTypeId: resourceId,
  expectedTemplateVersionId: resourceId,
  title: z.string().min(1),
  status: z.string().min(1),
  customFields,
});

const ticketPatch = z.strictObject({
  title: z.string().optional(),
  status: z.string().optional(),
  customFields: customFields.optional(),
});

const templateConstraints = z.strictObject({
  minLength: z.number().optional(),
  maxLength: z.number().optional(),
  minimum: z.union([z.number(), z.string()]).optional(),
  maximum: z.union([z.number(), z.string()]).optional(),
  options: z.array(enumOption).optional(),
  multiple: z.boolean().optional(),
});

const templateConstraintsInput = templateConstraints.extend({
  /** `reuse` confirms that a previously published key still means the same option. */
  options: z
    .array(z.strictObject({ key: z.string(), labels: labelInput, reuse: z.literal(true).optional() }))
    .optional(),
});

const templateFieldInput = z.strictObject({
  fieldId: resourceId,
  labels: labelInput.optional(),
  required: z.boolean(),
  constraints: templateConstraintsInput.optional(),
});

export type TemplateFieldInput = z.infer<typeof templateFieldInput>;

const ticketTypeCreation = z.strictObject({
  key: z.string().min(1),
  name: z.string().min(1),
  fields: z.array(templateFieldInput),
});

const ticketTypeIcon = z.enum([
  "TICKET",
  "BUG",
  "CHECK_SQUARE",
  "BOOK_OPEN",
  "FILE_TEXT",
  "FLAG",
  "LIGHTBULB",
  "WRENCH",
  "SHIELD",
]);

const ticketTypePatch = z.strictObject({
  name: z.string().optional(),
  status: typeStatus.optional(),
  color: z.string().optional(),
  icon: ticketTypeIcon.optional(),
});

// List and mutation acknowledgements do not transfer potentially large custom field values.
const ticketSummary = ticket.omit({ customFields: true });

export const ticketListEnvelope = resourceEnvelope(z.array(ticketSummary));
export const ticketEnvelope = resourceEnvelope(ticketSummary);
export const ticketCreationEnvelope = resourceEnvelope(z.object({ id: resourceId }));
export const ticketDetailEnvelope = resourceEnvelope(ticketDetail);
export const ticketTypeListEnvelope = resourceEnvelope(z.array(ticketType.extend({ key: z.string().optional() })));
export const ticketTypeEnvelope = resourceEnvelope(managedTicketType);
export const templateHistoryEnvelope = resourceEnvelope(
  z.array(
    z.object({
      id: z.string(),
      version: z.number().int(),
      status: z.string(),
      activatedAt: z.iso.datetime({ offset: true }),
    }),
  ),
);

const templateVersion = z.object({
  id: resourceId,
  version: z.number().int().positive(),
  status: z.enum(["ACTIVE", "SUPERSEDED"]),
  activatedAt: z.iso.datetime({ offset: true }),
  supersededAt: z.iso.datetime({ offset: true }).nullish(),
  fields: z.array(templateField.extend({ fieldId: resourceId, constraints: templateConstraints.optional() })),
});

export type TemplateVersion = z.infer<typeof templateVersion>;
export const templateVersionEnvelope = resourceEnvelope(templateVersion);

const ticketHistoryChange = z.object({
  field: z.string(),
  before: z.unknown().nullish(),
  after: z.unknown().nullish(),
  sensitive: z.boolean(),
});

export const ticketHistoryEvent = z.object({
  id: z.string(),
  operation: z.enum(["CREATE", "UPDATE", "DELETE"]),
  actor: z.object({ id: z.string(), username: z.string(), type: z.string() }),
  occurredAt: z.iso.datetime({ offset: true }),
  changes: z.array(ticketHistoryChange),
});

export type TicketHistoryEvent = z.infer<typeof ticketHistoryEvent>;
export type TicketHistoryChange = z.infer<typeof ticketHistoryChange>;
export const ticketHistoryEnvelope = resourceEnvelope(z.array(ticketHistoryEvent));

export const ticketsContract = defineService({
  list: { input: ticketListInput, output: httpResult(ticketListEnvelope) },
  get: { input: z.strictObject({ id: resourceId }), output: httpResult(ticketDetailEnvelope) },
  create: { input: ticketCreation, output: httpResult(ticketCreationEnvelope) },
  update: { input: z.strictObject({ id: resourceId, patch: ticketPatch }), output: httpResult(ticketEnvelope) },
  history: {
    input: offsetPage.extend({ id: resourceId }),
    output: httpResult(ticketHistoryEnvelope),
  },
});

export const ticketTypesContract = defineService({
  list: { output: httpResult(ticketTypeListEnvelope) },
  listTemplates: { input: z.strictObject({ id: resourceId }), output: httpResult(templateHistoryEnvelope) },
  getTemplate: {
    input: z.strictObject({ id: resourceId, templateVersionId: resourceId }),
    output: httpResult(templateVersionEnvelope),
  },
  createTemplate: {
    input: z.strictObject({
      id: resourceId,
      expectedTemplateVersionId: resourceId,
      fields: z.array(templateFieldInput),
    }),
    output: httpResult(templateVersionEnvelope),
  },
  get: { input: z.strictObject({ id: resourceId }), output: httpResult(ticketTypeEnvelope) },
  create: { input: ticketTypeCreation, output: httpResult(ticketTypeEnvelope) },
  update: { input: z.strictObject({ id: resourceId, patch: ticketTypePatch }), output: httpResult(ticketTypeEnvelope) },
});
