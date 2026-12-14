import type { HandlerInput, MethodOutput, ServiceContract, ServiceContracts } from "@taskmigo/protocol";
import type { HttpClient } from "./transport/http/http-client";

export interface HandlerContext {
  readonly signal: AbortSignal;
  readonly http: HttpClient;
}

export type ServiceHandlers<S extends ServiceContract> = {
  [M in keyof S]: (
    input: HandlerInput<S[M]>,
    context: HandlerContext,
  ) => MethodOutput<S[M]> | Promise<MethodOutput<S[M]>>;
};

export type ContractHandlers<C extends ServiceContracts> = {
  [S in keyof C]: ServiceHandlers<C[S]>;
};

export function defineServiceHandlers<S extends ServiceContract>(
  _contract: S,
  handlers: ServiceHandlers<NoInfer<S>>,
): ServiceHandlers<S> {
  return handlers;
}
