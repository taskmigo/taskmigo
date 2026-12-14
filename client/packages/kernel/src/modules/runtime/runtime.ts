import type { runtimeContract } from "@taskmigo/protocol";
import type { ContractHandler } from "#/contract-handler.ts";

/** Built-in, synchronous transport readiness probe; performs no I/O. */
export class Runtime implements ContractHandler<typeof runtimeContract> {
  ping(): "ready" {
    return "ready";
  }
}
