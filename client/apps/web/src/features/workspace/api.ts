import { z } from "zod";

const pagination = z.object({
  currentPage: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  totalItems: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
});

export const envelope = z.object({
  success: z.literal(true),
  data: z.unknown(),
  meta: z.object({ pagination: z.object({ offset: pagination }).optional() }),
});

export const workItem = z.object({
  id: z.string(),
  ticketTypeId: z.string(),
  title: z.string(),
  status: z.string(),
  updatedAt: z.iso.datetime({ offset: true }),
  customFields: z.record(z.string(), z.unknown()).optional(),
});

export const templateField = z.object({
  key: z.string(),
  label: z.string(),
  dataType: z.enum(["STRING", "NUMBER", "BOOLEAN", "DATE", "DATETIME", "UUID", "ENUM"]),
  required: z.boolean(),
  constraints: z.record(z.string(), z.unknown()).optional(),
});

export const workType = z.object({
  id: z.string(),
  name: z.string(),
  status: z.string(),
  currentTemplate: z.object({ id: z.string(), fields: z.array(templateField) }).nullish(),
});

export type WorkItem = z.infer<typeof workItem>;
export type WorkType = z.infer<typeof workType>;
export type ApiEnvelope = z.infer<typeof envelope>;

export class WorkspaceRequestError extends Error {
  constructor(readonly status: number) {
    super(status === 403 ? "You do not have access to this resource." : "Unable to load this resource. Try again.");
  }
}

export async function requestWorkspace(path: string, options?: RequestInit): Promise<ApiEnvelope> {
  const headers = new Headers(options?.headers);
  headers.set("Accept", "application/json");
  const response = await fetch("/api/bff/v0/" + path, {
    ...options,
    headers,
    cache: "no-store",
  });
  if (!response.ok) {
    throw new WorkspaceRequestError(response.status);
  }
  return envelope.parse(await response.json());
}
