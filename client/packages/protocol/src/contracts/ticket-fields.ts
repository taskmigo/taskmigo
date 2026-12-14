import { z } from "zod";
import { defineService } from "#/define-service.ts";
import { httpResult, resourceEnvelope } from "#/contracts/resource.ts";

export const fieldDataType = z.enum(["STRING", "NUMBER", "BOOLEAN", "DATE", "DATETIME", "UUID", "ENUM"]);

export const registeredField = z.object({
  id: z.string(),
  key: z.string(),
  label: z.string(),
  dataType: fieldDataType,
  status: z.enum(["ACTIVE", "ARCHIVED"]),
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

const label = z
  .string()
  .max(200)
  .refine((value) => value.trim().length > 0);

export const ticketFieldsContract = defineService({
  list: {
    output: httpResult(fieldListEnvelope),
  },
  get: {
    input: z.strictObject({ id: fieldId }),
    output: detailResult,
  },
  create: {
    input: z.strictObject({
      key: z
        .string()
        .max(200)
        .regex(/^[A-Za-z][A-Za-z0-9_]*$/),
      label,
      dataType: fieldDataType,
    }),
    output: detailResult,
  },
  rename: {
    input: z.strictObject({ id: fieldId, label }),
    output: detailResult,
  },
  archive: {
    input: z.strictObject({ id: fieldId }),
    output: detailResult,
  },
});
