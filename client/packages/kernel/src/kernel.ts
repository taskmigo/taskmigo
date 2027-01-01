import { globalSingleton } from "@taskmigo/foundation/runtime";
import { notification, contracts, validateServiceContracts, type ServiceContracts } from "@taskmigo/protocol";
import type { ContractHandlers, HandlerContext } from "#/contract-handler.ts";
import { AccountSettings } from "#/modules/account-settings/account-settings.ts";
import { Runtime } from "#/modules/runtime/runtime.ts";
import type { LocalLanguageWorker } from "#/modules/language/local-language-worker.ts";
import { Language } from "#/modules/language/language.ts";
import { Organizations } from "#/modules/organizations/organizations.ts";
import { OrganizationPeople } from "#/modules/identity/organization-people.ts";
import { OrganizationDirectory } from "#/modules/organizations/organization-directory.ts";
import { ProjectMembers } from "#/modules/projects/project-members.ts";
import { Projects } from "#/modules/projects/projects.ts";
import { TicketFields } from "#/modules/ticket-fields/ticket-fields.ts";
import { Grants, Groups, Users } from "#/modules/identity/identity.ts";
import { AclLogs, Roles, StatementPlayground, Statements } from "#/modules/authorization/authorization.ts";
import { TicketDiscussions } from "#/modules/ticketing/ticket-discussions.ts";
import { Tickets, TicketTypes } from "#/modules/ticketing/ticketing.ts";
import { Audit, Configuration } from "#/modules/system/system.ts";
import { UIAccess } from "#/modules/ui-access/ui-access.ts";
import { Email } from "#/modules/email/email.ts";
import {
  attachDispatcher,
  createDispatcher,
  type DispatchMethod,
  type KernelConnection,
  type KernelExecution,
  type KernelOptions,
} from "#/transport/dispatcher.ts";

/** One complete implementation of the built-in Protocol contracts. */
export type KernelModules = ContractHandlers<typeof contracts>;

const EXECUTION_BUDGET = Symbol.for("taskmigo.kernel.execution-budget");

export function createDefaultModules(language = new Language()): KernelModules {
  return {
    runtime: new Runtime(),
    accountSettings: new AccountSettings(),
    language,
    organizations: new Organizations(),
    projects: new Projects(),
    projectMembers: new ProjectMembers(),
    ticketFields: new TicketFields(),
    tickets: new Tickets(),
    ticketTypes: new TicketTypes(),
    ticketDiscussions: new TicketDiscussions(),
    users: new Users(),
    groups: new Groups(),
    grants: new Grants(),
    organizationPeople: new OrganizationPeople(),
    organizationDirectory: new OrganizationDirectory(),
    roles: new Roles(),
    statements: new Statements(),
    statementPlayground: new StatementPlayground(),
    aclLogs: new AclLogs(),
    audit: new Audit(),
    configuration: new Configuration(),
    email: new Email(),
    uiAccess: new UIAccess(),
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

function createRegistry<C extends ServiceContracts>(definitions: C, modules: ContractHandlers<NoInfer<C>>) {
  validateServiceContracts(definitions);

  const registry = new Map<string, DispatchMethod>();
  const implementations = modules as unknown as Record<string, Record<string, DispatchMethod["invoke"]>>;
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

/** Create an isolated native channel for an explicit contract and its matching modules. */
export function connectContractKernel<C extends ServiceContracts>(
  definitions: C,
  modules: ContractHandlers<NoInfer<C>>,
  options: KernelOptions = {},
): KernelConnection {
  return createDispatcher(createRegistry(definitions, modules), options);
}

/** Attach the built-in Kernel to a transferred port in the existing execution realm. */
export function attachKernel(
  port: MessagePort,
  options: KernelOptions = {},
  localLanguage?: LocalLanguageWorker,
): KernelExecution {
  const budget = globalSingleton(EXECUTION_BUDGET, () => ({ active: 0, maxInFlight: 64 }));

  const language = new Language(
    localLanguage,
    (session, message) => port.postMessage({ ...notification("language.message"), params: { session, message } }),
    options,
  );

  return attachDispatcher(
    port,
    createRegistry(contracts, createDefaultModules(language)),
    options,
    budget,
    () => language.disconnect(),
    (session) => language.acknowledge(session),
  );
}

/** Create an isolated built-in Kernel connection without a Worker. */
export function connectKernel(
  modules: KernelModules = createDefaultModules(),
  options: KernelOptions = {},
): KernelConnection {
  return connectContractKernel(contracts, modules, options);
}
