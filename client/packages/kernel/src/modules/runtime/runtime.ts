import type { runtimeContract } from "@taskmigo/protocol";
import type { ContractHandler } from "../../contract-handler";

export class Runtime implements ContractHandler<typeof runtimeContract> {
  ping(): "ready" {
    return "ready";
  }
}
