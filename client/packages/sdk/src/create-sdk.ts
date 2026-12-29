import {
  contracts,
  validateServiceContracts,
  type MethodContract,
  type MethodInput,
  type MethodOutput,
  type ServiceContracts,
} from "@taskmigo/protocol";
import { TransportClient, type Listener, type ClientOptions, type OperationOptions } from "#/transport/client.ts";

type SdkMethod<M extends MethodContract> = "input" extends keyof M
  ? (input: MethodInput<M>, options?: OperationOptions) => Promise<MethodOutput<M>>
  : (options?: OperationOptions) => Promise<MethodOutput<M>>;

/** Read-only namespaced API inferred from the contract schemas. */
export type SdkServices<C extends ServiceContracts> = {
  readonly [S in keyof C]: {
    readonly [M in keyof C[S]]: SdkMethod<C[S][M]>;
  };
};

export type ContractClient<C extends ServiceContracts> = SdkServices<C>;

/** Host-owned connection. Pass only `sdk` to business features. */
export interface ClientConnection<C extends ServiceContracts> {
  readonly sdk: ContractClient<C>;
  /** Subscribe to remote termination or transport failure; returns an unsubscribe function. */
  onTerminated(listener: () => void): () => void;
  /** Disconnect locally and reject pending calls; does not terminate the Worker. */
  close(): void;
}

export type SdkClient = ContractClient<typeof contracts>;

const subscriptions = new WeakMap<object, TransportClient>();
export function subscribeLocalSession(
  language: SdkClient["language"],
  session: string,
  listener: Listener,
  signal: AbortSignal,
) {
  const transport = subscriptions.get(language);
  if (!transport) {
    throw new TypeError("Unknown language service");
  }
  transport.subscribe(session, listener, signal);
}

/** Let another view of a language service receive the messages of the sessions that the service opened. */
export function shareLocalSessions(language: SdkClient["language"], view: SdkClient["language"]) {
  const transport = subscriptions.get(language);
  if (transport) {
    subscriptions.set(view, transport);
  }
}

/** Create a typed client for explicit contracts using an existing SDK-side MessagePort. */
export function createContractClient<C extends ServiceContracts>(
  definitions: C,
  port: MessagePort,
  options: ClientOptions = {},
): ClientConnection<C> {
  validateServiceContracts(definitions);

  const transport = new TransportClient(port, options);

  const services = Object.fromEntries(
    Object.entries(definitions as ServiceContracts).map(([serviceName, service]) => [
      serviceName,
      Object.freeze(
        Object.fromEntries(
          Object.entries(service).map(([methodName, contract]) => {
            const name = serviceName + "." + methodName;

            const invoke = contract.input
              ? (input: unknown, operationOptions?: OperationOptions) =>
                  transport.call(name, contract, input as MethodInput<typeof contract>, operationOptions)
              : (operationOptions?: OperationOptions) => transport.call(name, contract, {}, operationOptions);

            return [methodName, invoke];
          }),
        ),
      ),
    ]),
  );

  if (services["language"]) {
    subscriptions.set(services["language"], transport);
  }

  // The exact keys and operation signatures are derived from the same contracts.
  return Object.freeze({
    sdk: Object.freeze(services) as ContractClient<C>,
    close: () => transport.close(),
    onTerminated: (listener: () => void) => transport.onTerminated(listener),
  });
}

/** Create the built-in SDK. The caller owns the connection and its teardown. */
export function createClient(port: MessagePort, options: ClientOptions = {}): ClientConnection<typeof contracts> {
  return createContractClient(contracts, port, options);
}
