import type { runtimeContract } from "@taskmigo/protocol";
import type { ContractHandler } from "../../define-service-handlers";

export class Runtime implements ContractHandler<typeof runtimeContract> {
  ping(): "ready" {
    return "ready";
  }
}
