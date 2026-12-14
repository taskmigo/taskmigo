import { z } from "zod";

/** Exact-match version of the business MessageChannel protocol, not the Worker control channel. */
export const protocolVersion = 1;

export const requestIdSchema = z.object({ id: z.string().min(1).max(128) });

export const requestSchema = z.strictObject({
  kind: z.literal("request"),
  version: z.number().int().positive(),
  id: requestIdSchema.shape.id,
  method: z.string().min(1).max(129),
  input: z.unknown(),
});

export const cancelSchema = z.strictObject({
  kind: z.literal("cancel"),
  version: z.literal(protocolVersion),
  id: requestIdSchema.shape.id,
});

export const remoteErrorSchema = z.enum([
  "INVALID_REQUEST",
  "UNSUPPORTED_VERSION",
  "UNKNOWN_METHOD",
  "INTERNAL_ERROR",
  "RESOURCE_LIMIT",
  "PAYLOAD_LIMIT",
  "TIMEOUT",
]);

/** Remote dispatch errors, independent of HTTP failure statuses in business results. */
export type RemoteError = z.output<typeof remoteErrorSchema>;

const responseHeader = {
  kind: z.literal("response"),
  version: z.literal(protocolVersion),
  id: requestIdSchema.shape.id,
};

export const responseSchema = z.discriminatedUnion("ok", [
  z.strictObject({ ...responseHeader, ok: z.literal(true), result: z.unknown() }),
  z.strictObject({ ...responseHeader, ok: z.literal(false), error: remoteErrorSchema }),
]);

export type Response = z.output<typeof responseSchema>;

export const terminationSchema = z.strictObject({
  kind: z.literal("event"),
  version: z.literal(protocolVersion),
  event: z.literal("runtime.terminated"),
});

export const disconnectSchema = z.strictObject({
  kind: z.literal("event"),
  version: z.literal(protocolVersion),
  event: z.literal("runtime.disconnect"),
});

export const kernelMessageSchema = z.union([responseSchema, terminationSchema]);
