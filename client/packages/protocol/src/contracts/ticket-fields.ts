import { z } from "zod";
import { defineService } from "#/define-service.ts";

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

const meta = z.object({
  pagination: z
    .object({
      offset: z.object({
        currentPage: z.number().int().positive(),
        pageSize: z.number().int().positive(),
        totalItems: z.number().int().nonnegative(),
        totalPages: z.number().int().nonnegative(),
      }),
    })
    .optional(),
});

export const fieldListEnvelope = z.object({ success: z.literal(true), data: registeredFields, meta });
export const fieldDetailEnvelope = z.object({ success: z.literal(true), data: fieldDetails, meta });

const httpFailure = z.object({ ok: z.literal(false), status: z.number().int().min(400).max(599) });
const detailResult = z.discriminatedUnion("ok", [z.object({ ok: z.literal(true), value: fieldDetails }), httpFailure]);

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
    output: z.discriminatedUnion("ok", [z.object({ ok: z.literal(true), value: fieldListEnvelope }), httpFailure]),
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
