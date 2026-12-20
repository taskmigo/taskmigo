import { languageMessage } from "#/contracts/language-session.ts";
import { z } from "zod";

// This is the application contract revision. JSON-RPC itself stays at 2.0.
export const contractVersion = 2;
const jsonrpc = z.literal("2.0");
const identifier = z.union([z.string().min(1).max(128), z.number().int()]);
export const requestIdSchema = z.object({ id: identifier });
export const requestSchema = z.strictObject({
  jsonrpc,
  id: identifier.optional(),
  method: z.string().min(1).max(129),
  params: z.unknown().optional(),
});
export const parametersSchema = z.strictObject({ version: z.number().int(), input: z.unknown() });
export const cancelSchema = z.strictObject({
  jsonrpc,
  method: z.literal("$/cancelRequest"),
  params: z.strictObject({ id: identifier }),
});
export const errorCodes = {
  INVALID_REQUEST: -32_600,
  UNKNOWN_METHOD: -32_601,
  INVALID_PARAMS: -32_602,
  INTERNAL_ERROR: -32_603,
  UNSUPPORTED_VERSION: -32_001,
  RESOURCE_LIMIT: -32_002,
  PAYLOAD_LIMIT: -32_003,
  TIMEOUT: -32_004,
  CANCELLED: -32_800,
} as const;
export type RemoteError = keyof typeof errorCodes;

const errorSchema = z
  .strictObject({ code: z.number().int(), message: z.enum(Object.keys(errorCodes) as RemoteError[]) })
  .refine((error) => errorCodes[error.message] === error.code);

export const responseSchema = z.union([
  z.strictObject({ jsonrpc, id: identifier, result: z.unknown() }).refine((value) => value.result !== undefined),
  z.strictObject({ jsonrpc, id: identifier.nullable(), error: errorSchema }),
]);
export type Response = z.output<typeof responseSchema>;
export function failure(id: Response["id"], message: RemoteError): Response {
  return { jsonrpc: "2.0", id, error: { code: errorCodes[message], message } };
}
export function notice(method: string) {
  return z.strictObject({ jsonrpc, method: z.literal(method) });
}
export const disconnectSchema = notice("runtime.disconnect");
const session = z.strictObject({ session: z.uuid() });
export const languageAck = z.strictObject({ jsonrpc, method: z.literal("language.ack"), params: session });
export const languageEvent = z.strictObject({
  jsonrpc,
  method: z.literal("language.message"),
  params: session.extend({ message: languageMessage.nullable() }),
});
export const kernelMessageSchema = z.union([responseSchema, languageEvent, notice("runtime.terminated")]);
