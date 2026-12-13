import { contracts, type ServiceContracts } from "@taskmigo/protocol";
import type { ContractHandlers, HandlerContext } from "./define-service-handlers";
import { runtimeService } from "./services/runtime/index";
import { createDispatcher, type DispatchMethod, type KernelConnection } from "./transport/dispatcher";

export type KernelHandlers = ContractHandlers<typeof contracts>;

const defaultHandlers: KernelHandlers = {
  runtime: runtimeService,
};

export function connectContractKernel<C extends ServiceContracts>(
  definitions: C,
  handlers: ContractHandlers<C>,
): KernelConnection {
  const registry = new Map<string, DispatchMethod>();
  const implementations = handlers as unknown as Record<string, Record<string, DispatchMethod["invoke"]>>;
  for (const [serviceName, service] of Object.entries(definitions as ServiceContracts)) {
    for (const [methodName, contract] of Object.entries(service)) {
      const invoke = implementations[serviceName]?.[methodName];
      if (typeof invoke !== "function") {
        throw new TypeError("Missing Kernel handler: " + serviceName + "." + methodName);
      }

      // Dispatch validates the input schema before invoking the paired implementation.
      registry.set(serviceName + "." + methodName, {
        contract,
        invoke: (input: unknown, context: HandlerContext) => invoke(input, context),
      });
    }
  }

  return createDispatcher(registry);
}

export function connectKernel(handlers: KernelHandlers = defaultHandlers): KernelConnection {
  return connectContractKernel(contracts, handlers);
}
