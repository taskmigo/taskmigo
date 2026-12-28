import { z } from "zod";
import { defineService } from "#/define-service.ts";
import { httpResult, organizationScope, resourceEnvelope } from "#/contracts/resource.ts";

export const fieldDataType = z.enum(["STRING", "NUMBER", "BOOLEAN", "DATE", "DATETIME", "UUID", "ENUM"]);

/** Explicitly provided display text by language; a missing translation falls back to English on display. */
export const localizedLabels = z.object({ en: z.string() }).catchall(z.string());

export type LocalizedLabels = z.infer<typeof localizedLabels>;

/** One allowed ENUM option: values are stored and compared by key, never by label. */
export const enumOption = z.object({ key: z.string(), labels: localizedLabels });

export type EnumOption = z.infer<typeof enumOption>;

export const registeredField = z.object({
  id: z.string(),
  key: z.string(),
  labels: localizedLabels,
  dataType: fieldDataType,
  status: z.enum(["ACTIVE", "ARCHIVED"]),
  /** Option keys any Template version of this Field has published; they stay reserved for the same option. */
  publishedOptions: z.array(enumOption),
});

export const registeredFields = z.array(registeredField);
export type RegisteredField = z.infer<typeof registeredField>;
export type FieldDataType = z.infer<typeof fieldDataType>;

export const fieldDetails = registeredField.extend({
  operators: z.array(z.string()),
  sortable: z.boolean(),
  nullable: z.boolean(),
});

export type FieldDetails = z.infer<typeof fieldDetails>;

export const fieldListEnvelope = resourceEnvelope(registeredFields);
export const fieldDetailEnvelope = resourceEnvelope(fieldDetails);

const detailResult = httpResult(fieldDetails);

const fieldId = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9_-]+$/);

/** Only the mandatory English text is checked here; the server owns the remaining label rules. */
export const labelInput = localizedLabels.refine(({ en }) => en.trim().length > 0);

const fieldInput = organizationScope.extend({ id: fieldId });

export const ticketFieldsContract = defineService({
  list: {
    input: organizationScope,
    output: httpResult(fieldListEnvelope),
  },
  get: {
    input: fieldInput,
    output: detailResult,
  },
  create: {
    input: organizationScope.extend({
      key: z
        .string()
        .max(200)
        .regex(/^[A-Za-z][A-Za-z0-9_]*$/),
      labels: labelInput,
      dataType: fieldDataType,
    }),
    output: detailResult,
  },
  /** Omitted languages keep their text; `null` removes a translation. */
  updateLabels: {
    input: fieldInput.extend({ labels: z.record(z.string(), z.string().nullable()) }),
    output: detailResult,
  },
  archive: {
    input: fieldInput,
    output: detailResult,
  },
});
