import { contracts, validateServiceContracts, type ServiceContracts } from "@taskmigo/protocol";
import type { ContractHandlers, HandlerContext } from "./define-service-handlers";
import { Runtime } from "./modules/runtime/runtime";
import { TicketFields } from "./modules/ticket-fields/ticket-fields";
import {
  attachDispatcher,
  createDispatcher,
  type DispatchMethod,
  type KernelConnection,
  type KernelExecution,
  type KernelOptions,
} from "./transport/dispatcher";

export type KernelHandlers = ContractHandlers<typeof contracts>;

function createDefaultHandlers(): KernelHandlers {
  return {
    runtime: new Runtime(),
    ticketFields: new TicketFields(),
  };
}

function resolveMethod(implementation: object, name: string): DispatchMethod["invoke"] | undefined {
  const own = Object.getOwnPropertyDescriptor(implementation, name);
  if (own) {
    return typeof own.value === "function" ? (own.value as DispatchMethod["invoke"]) : undefined;
  }
  // Only a method declared directly by the instance's class is eligible.
  const prototype = Object.getPrototypeOf(implementation) as object | null;
  if (!prototype || prototype === Object.prototype) {
    return undefined;
  }
  const constructor = Object.getOwnPropertyDescriptor(prototype, "constructor")?.value;
  if (typeof constructor !== "function" || constructor.prototype !== prototype) {
    return undefined;
  }
  const descriptor = Object.getOwnPropertyDescriptor(prototype, name);

  return typeof descriptor?.value === "function" ? (descriptor.value as DispatchMethod["invoke"]) : undefined;
}

function createRegistry<C extends ServiceContracts>(definitions: C, handlers: ContractHandlers<NoInfer<C>>) {
  validateServiceContracts(definitions);

  const registry = new Map<string, DispatchMethod>();
  const implementations = handlers as unknown as Record<string, Record<string, DispatchMethod["invoke"]>>;
  for (const [serviceName, service] of Object.entries(definitions as ServiceContracts)) {
    for (const [methodName, contract] of Object.entries(service)) {
      const implementation = implementations[serviceName];
      if (!Object.hasOwn(implementations, serviceName) || !implementation) {
        throw new TypeError("Missing own Kernel module: " + serviceName);
      }
      const invoke = resolveMethod(implementation, methodName);
      if (!invoke) {
        throw new TypeError("Missing declared Kernel handler: " + serviceName + "." + methodName);
      }

      // Dispatch validates the input schema before invoking the paired implementation.
      registry.set(serviceName + "." + methodName, {
        contract,
        invoke: (input: unknown, context: HandlerContext) => invoke.call(implementation, input, context),
      });
    }
  }

  return registry;
}

export function connectContractKernel<C extends ServiceContracts>(
  definitions: C,
  handlers: ContractHandlers<NoInfer<C>>,
  options: KernelOptions = {},
): KernelConnection {
  return createDispatcher(createRegistry(definitions, handlers), options);
}

export function attachKernel(port: MessagePort, options: KernelOptions = {}): KernelExecution {
  return attachDispatcher(port, createRegistry(contracts, createDefaultHandlers()), options);
}

export function connectKernel(
  handlers: KernelHandlers = createDefaultHandlers(),
  options: KernelOptions = {},
): KernelConnection {
  return connectContractKernel(contracts, handlers, options);
}
