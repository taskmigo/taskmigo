import { z } from "zod";

/** Typed offset pagination shared by the existing resource lists. */
export const offsetPage = z.strictObject({
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
});

export type OffsetPage = z.infer<typeof offsetPage>;

/**
 * Selects the Organization that the work belongs to; the default Organization when it is missing. Only the backend
 * decides whether the Organization exists and may be used.
 */
export const organizationScope = z.strictObject({ organizationId: z.uuid().optional() });

/**
 * Selects the Organization or one of its Projects that the work belongs to; the default Organization when both are
 * missing.
 */
export const workScope = organizationScope.extend({ projectId: z.uuid().optional() });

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

/** Common presentation shape; specific operations retain their own data schemas. */
export type ResourceEnvelope<T = unknown> = { success: true; data: T; meta: z.infer<typeof meta> };

export function resourceEnvelope<T extends z.ZodType>(data: T) {
  return z.object({ success: z.literal(true), data, meta });
}

/** HTTP failures retain the status and the Request ID without exposing backend error bodies. */
export function httpResult<T extends z.ZodType>(value: T) {
  return z.discriminatedUnion("ok", [
    z.object({ ok: z.literal(true), value }),
    z.object({ ok: z.literal(false), status: z.number().int().min(400).max(599), requestId: z.string().optional() }),
  ]);
}
