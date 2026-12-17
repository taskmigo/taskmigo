import type { HandlerInput, MethodOutput, ServiceContract, ServiceContracts } from "@taskmigo/protocol";

/** Per-operation context; modules must not retain it as session state. */
export interface HandlerContext {
  /** Cooperative cancellation; only read-only HTTP operations are cancellable after dispatch. */
  readonly signal: AbortSignal;
}

/** Maps every contract method to its validated input and required output. */
export type ContractHandler<S extends ServiceContract> = {
  [M in keyof S]: (
    input: HandlerInput<S[M]>,
    context: HandlerContext,
  ) => MethodOutput<S[M]> | Promise<MethodOutput<S[M]>>;
};

/** Complete set of modules for a contract composition. */
export type ContractHandlers<C extends ServiceContracts> = {
  [S in keyof C]: ContractHandler<C[S]>;
};

/** Type-check an object-based handler against its contract without widening inference. */
export function defineContractHandler<S extends ServiceContract>(
  _contract: S,
  handlers: ContractHandler<NoInfer<S>>,
): ContractHandler<S> {
  return handlers;
}
