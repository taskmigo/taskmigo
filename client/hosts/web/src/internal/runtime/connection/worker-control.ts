declare const process: { env: { NODE_ENV: string } };
import { isTraceConfig, type TraceConfig } from "@taskmigo/protocol";
import { z } from "zod";

const control = z.strictObject({
  jsonrpc: z.literal("2.0"),
  method: z.enum(["kernel.connect", "kernel.disconnect"]),
  params: z.strictObject({
    id: z.number().int().positive(),
    ...(process.env.NODE_ENV === "production" ? {} : { debug: z.custom<TraceConfig>(isTraceConfig).optional() }),
  }),
});

export type WorkerControlMessage = z.output<typeof control> & { params: { debug?: TraceConfig | undefined } };
export function isWorkerControlMessage(value: unknown): value is WorkerControlMessage {
  return control.safeParse(value).success;
}
