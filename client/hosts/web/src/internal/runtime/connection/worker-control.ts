declare const process: { env: { NODE_ENV: string; TASKMIGO_RPC_DIAGNOSTICS?: string } };
import { isTraceConfig, type TraceConfig } from "@taskmigo/protocol";
import { z } from "zod";

const development = process.env.NODE_ENV !== "production" || process.env.TASKMIGO_RPC_DIAGNOSTICS === "1";

const control = z.strictObject({
  jsonrpc: z.literal("2.0"),
  method: z.enum(["kernel.connect", "kernel.disconnect"]),
  params: z.strictObject({
    id: z.number().int().positive(),
    ...(development ? { debug: z.custom<TraceConfig>(isTraceConfig).optional() } : {}),
  }),
});

export type WorkerControlMessage = z.output<typeof control> & { params: { debug?: TraceConfig | undefined } };
export function isWorkerControlMessage(value: unknown): value is WorkerControlMessage {
  return control.safeParse(value).success;
}
