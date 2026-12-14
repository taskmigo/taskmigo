import type { HandlerInput, MethodOutput, ServiceContract, ServiceContracts } from "@taskmigo/protocol";

export interface HandlerContext {
  readonly signal: AbortSignal;
}

export type ContractHandler<S extends ServiceContract> = {
  [M in keyof S]: (
    input: HandlerInput<S[M]>,
    context: HandlerContext,
  ) => MethodOutput<S[M]> | Promise<MethodOutput<S[M]>>;
};

export type ContractHandlers<C extends ServiceContracts> = {
  [S in keyof C]: ContractHandler<C[S]>;
};

export function defineServiceHandlers<S extends ServiceContract>(
  _contract: S,
  handlers: ContractHandler<NoInfer<S>>,
): ContractHandler<S> {
  return handlers;
}
