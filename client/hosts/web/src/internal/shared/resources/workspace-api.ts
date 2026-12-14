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
