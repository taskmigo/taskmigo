import { z } from "zod";
import { isBoundedPayload } from "#/transport/limits.ts";

const id = z.union([z.string().max(128), z.number().int()]);
const version = z.literal("2.0");
const payload = z.record(z.string(), z.unknown());

/** Ordinary JSON-RPC messages for a single LSP session. No transport objects cross the SDK. */
export const languageMessage = z
  .unknown()
  .refine((message) => isBoundedPayload(message, 98_304))
  .pipe(
    z.union([
      z.strictObject({
        jsonrpc: version,
        method: z.string().min(1).max(128),
        id: id.optional(),
        params: payload.optional(),
      }),
      z
        .strictObject({ jsonrpc: version, id: id.nullable(), result: z.unknown() })
        .refine((value) => Object.hasOwn(value, "result")),
      z.strictObject({
        jsonrpc: version,
        id: id.nullable(),
        error: z.strictObject({ code: z.number().int(), message: z.string().max(2048), data: z.unknown().optional() }),
      }),
    ]),
  );

export type LanguageMessage = z.output<typeof languageMessage>;
