import {
  contracts,
  validateServiceContracts,
  type MethodContract,
  type MethodInput,
  type MethodOutput,
  type ServiceContracts,
} from "@taskmigo/protocol";
import { TransportClient, type ClientOptions, type OperationOptions } from "#/transport/client.ts";

type SdkMethod<M extends MethodContract> = "input" extends keyof M
  ? (input: MethodInput<M>, options?: OperationOptions) => Promise<MethodOutput<M>>
  : (options?: OperationOptions) => Promise<MethodOutput<M>>;

export type SdkServices<C extends ServiceContracts> = {
  readonly [S in keyof C]: {
    readonly [M in keyof C[S]]: SdkMethod<C[S][M]>;
  };
};

export type ContractClient<C extends ServiceContracts> = SdkServices<C>;

export interface ClientConnection<C extends ServiceContracts> {
  readonly sdk: ContractClient<C>;
  onTerminated(listener: () => void): () => void;
  close(): void;
}

export type SdkClient = ContractClient<typeof contracts>;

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

  // The exact keys and operation signatures are derived from the same contracts.
  return Object.freeze({
    sdk: Object.freeze(services) as ContractClient<C>,
    close: () => transport.close(),
    onTerminated: (listener: () => void) => transport.onTerminated(listener),
  });
}

export function createClient(port: MessagePort, options: ClientOptions = {}): ClientConnection<typeof contracts> {
  return createContractClient(contracts, port, options);
}
