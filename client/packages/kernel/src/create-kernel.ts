import { contracts, validateServiceContracts, type ServiceContracts } from "@taskmigo/protocol";
import type { ContractHandlers, HandlerContext } from "./define-service-handlers";
import { runtimeService } from "./services/runtime/index";
import { ticketFieldService } from "./services/ticket-fields/index";
import {
  createDispatcher,
  type DispatchMethod,
  type KernelConnection,
  type KernelOptions,
} from "./transport/dispatcher";

export type KernelHandlers = ContractHandlers<typeof contracts>;

const defaultHandlers: KernelHandlers = {
  runtime: runtimeService,
  ticketFields: ticketFieldService,
};

export function connectContractKernel<C extends ServiceContracts>(
  definitions: C,
  handlers: ContractHandlers<NoInfer<C>>,
  options: KernelOptions = {},
): KernelConnection {
  validateServiceContracts(definitions);

  const registry = new Map<string, DispatchMethod>();
  const implementations = handlers as unknown as Record<string, Record<string, DispatchMethod["invoke"]>>;
  for (const [serviceName, service] of Object.entries(definitions as ServiceContracts)) {
    for (const [methodName, contract] of Object.entries(service)) {
      const implementation = implementations[serviceName];
      if (
        !Object.hasOwn(implementations, serviceName) ||
        !implementation ||
        !Object.hasOwn(implementation, methodName)
      ) {
        throw new TypeError("Missing own Kernel handler: " + serviceName + "." + methodName);
      }
      const invoke = implementation[methodName];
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

  return createDispatcher(registry, options);
}

export function connectKernel(
  handlers: KernelHandlers = defaultHandlers,
  options: KernelOptions = {},
): KernelConnection {
  return connectContractKernel(contracts, handlers, options);
}
