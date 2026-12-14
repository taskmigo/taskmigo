import {
  boundedInteger,
  cancelSchema,
  disconnectSchema,
  emptyInputSchema,
  isBoundedPayload,
  protocolVersion,
  requestIdSchema,
  requestSchema,
  resolveTransportLimits,
  type MethodContract,
  type RemoteError,
  type Response,
  type TransportLimitOptions,
  type TransportLimits,
} from "@taskmigo/protocol";

import type { HandlerContext } from "../define-service-handlers";
import { HttpClient } from "./http/http-client";

export interface DispatchMethod {
  readonly contract: MethodContract;
  invoke(input: unknown, context: HandlerContext): unknown;
}

export interface KernelConnection {
  readonly port: MessagePort;
  close(): void;
  shutdown(): Promise<void>;
}

export interface KernelOptions extends TransportLimitOptions {
  readonly executionTimeoutMs?: number;
}

interface ActiveOperation {
  readonly controller: AbortController;
  readonly deadline: ReturnType<typeof setTimeout>;
  readonly completion: Promise<void>;
}

class KernelDispatcher {
  readonly #kernelPort: MessagePort;
  readonly #registry: ReadonlyMap<string, DispatchMethod>;
  readonly #active = new Map<string, ActiveOperation>();
  readonly #http = new HttpClient();
  readonly #limits: TransportLimits;
  readonly #executionTimeoutMs: number;
  #closed = false;
  readonly port: MessagePort;

  constructor(registry: ReadonlyMap<string, DispatchMethod>, options: KernelOptions) {
    this.#limits = resolveTransportLimits(options);

    this.#executionTimeoutMs = boundedInteger(
      options.executionTimeoutMs ?? 30_000,
      2_147_483_647,
      "executionTimeoutMs",
    );

    const { port1, port2 } = new MessageChannel();

    this.#kernelPort = port1;
    this.port = port2;
    this.#registry = registry;
    port1.addEventListener("message", this.#receive);
    port1.addEventListener("messageerror", this.#receiveError);
    port1.start();
  }

  #shutdown() {
    if (this.#closed) {
      return;
    }
    this.#closed = true;
    this.#kernelPort.removeEventListener("message", this.#receive);
    this.#kernelPort.removeEventListener("messageerror", this.#receiveError);
    this.#kernelPort.close();
    for (const operation of this.#active.values()) {
      clearTimeout(operation.deadline);
      operation.controller.abort();
    }
  }

  close(): void {
    if (this.#closed) {
      return;
    }
    try {
      this.#kernelPort.postMessage({ kind: "event", version: protocolVersion, event: "runtime.terminated" });
    } finally {
      this.#shutdown();
    }
  }

  // Disconnect may have already aborted these operations. Keep their completion
  // records until settlement so a later Worker shutdown can still drain them.
  async shutdown(): Promise<void> {
    this.close();
    await Promise.allSettled([...this.#active.values()].map((operation) => operation.completion));
  }

  #reply(message: Response) {
    if (!this.#closed) {
      this.#kernelPort.postMessage(message);
    }
  }

  #fail(id: string, error: RemoteError) {
    this.#reply({ kind: "response", version: protocolVersion, id, ok: false, error });
  }

  readonly #receive = (event: MessageEvent<unknown>) => {
    if (disconnectSchema.safeParse(event.data).success) {
      this.#shutdown();

      return;
    }
    const cancellation = cancelSchema.safeParse(event.data);
    if (cancellation.success) {
      const { id } = cancellation.data;
      const operation = this.#active.get(id);
      if (operation) {
        clearTimeout(operation.deadline);
        operation.controller.abort();
      }

      return;
    }
    const parsed = requestSchema.safeParse(event.data);
    if (!parsed.success) {
      const correlation = requestIdSchema.safeParse(event.data);
      if (correlation.success && !this.#active.has(correlation.data.id)) {
        this.#fail(correlation.data.id, "INVALID_REQUEST");
      }

      return;
    }
    const { id, version, method, input } = parsed.data;
    if (this.#active.has(id)) {
      // A duplicate ID must not interfere with its original operation.
      return;
    }
    if (version !== protocolVersion) {
      this.#fail(id, "UNSUPPORTED_VERSION");

      return;
    }
    const operation = this.#registry.get(method);
    if (!operation) {
      this.#fail(id, "UNKNOWN_METHOD");

      return;
    }
    if (this.#active.size >= this.#limits.maxInFlight) {
      this.#fail(id, "RESOURCE_LIMIT");

      return;
    }
    if (!isBoundedPayload(input, this.#limits.maxPayloadBytes)) {
      this.#fail(id, "PAYLOAD_LIMIT");

      return;
    }
    const parsedInput = (operation.contract.input ?? emptyInputSchema).safeParse(input);
    if (!parsedInput.success) {
      this.#fail(id, "INVALID_REQUEST");

      return;
    }
    const controller = new AbortController();

    const deadline = setTimeout(() => {
      controller.abort();
      this.#fail(id, "TIMEOUT");
    }, this.#executionTimeoutMs);

    const activeOperation: ActiveOperation = {
      controller,
      deadline,
      completion: Promise.resolve().then(() => this.#execute(id, operation, parsedInput.data, activeOperation)),
    };

    this.#active.set(id, activeOperation);
    void activeOperation.completion;
  };

  async #execute(id: string, operation: DispatchMethod, input: unknown, activeOperation: ActiveOperation) {
    const { controller, deadline } = activeOperation;
    try {
      if (controller.signal.aborted) {
        return;
      }
      const output = await operation.invoke(input, { signal: controller.signal, http: this.#http });
      if (!controller.signal.aborted) {
        if (!isBoundedPayload(output, this.#limits.maxPayloadBytes)) {
          this.#fail(id, "PAYLOAD_LIMIT");

          return;
        }
        const result = operation.contract.output.parse(output);
        if (!isBoundedPayload(result, this.#limits.maxPayloadBytes)) {
          this.#fail(id, "PAYLOAD_LIMIT");

          return;
        }

        this.#reply({ kind: "response", version: protocolVersion, id, ok: true, result });
      }
    } catch {
      if (!controller.signal.aborted) {
        this.#fail(id, "INTERNAL_ERROR");
      }
    } finally {
      clearTimeout(deadline);
      if (this.#active.get(id) === activeOperation) {
        this.#active.delete(id);
      }
    }
  }

  readonly #receiveError = () => this.close();
}

export function createDispatcher(
  registry: ReadonlyMap<string, DispatchMethod>,
  options: KernelOptions,
): KernelConnection {
  const dispatcher = new KernelDispatcher(registry, options);

  return {
    port: dispatcher.port,
    close: () => dispatcher.close(),
    shutdown: () => dispatcher.shutdown(),
  };
}
