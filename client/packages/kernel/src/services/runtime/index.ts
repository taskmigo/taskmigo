import { runtimeContract } from "@taskmigo/protocol";
import { defineServiceHandlers } from "../../define-service-handlers";

export const runtimeService = defineServiceHandlers(runtimeContract, {
  ping: (): "ready" => "ready",
});
