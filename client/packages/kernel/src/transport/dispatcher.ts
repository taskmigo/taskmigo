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

import type { HandlerContext } from "#/contract-handler.ts";

export interface DispatchMethod {
  readonly contract: MethodContract;
  invoke(input: unknown, context: HandlerContext): unknown;
}

/** Owns one dispatcher and its port, not the containing Worker. */
export interface KernelExecution {
  /** Stop dispatch and signal cancellation; already-dispatched writes may continue. */
  close(): void;
  /** Close the connection and await actual handler settlement; the caller owns any upper bound. */
  shutdown(): Promise<void>;
}

/** In-process connection with an SDK-side port; useful for isolated contract tests. */
export interface KernelConnection extends KernelExecution {
  readonly port: MessagePort;
}

export interface KernelOptions extends TransportLimitOptions {
  /** Cooperative handler deadline, in milliseconds. Does not undo committed writes. Defaults to 30 seconds. */
  readonly executionTimeoutMs?: number;
}

interface ExecutionBudget {
  active: number;
  readonly maxInFlight: number;
}

interface ActiveOperation {
  readonly controller: AbortController;
  readonly deadline: ReturnType<typeof setTimeout>;
  readonly completion: Promise<void>;
  readonly budget: ExecutionBudget | undefined;
}

class KernelDispatcher {
  readonly #kernelPort: MessagePort;
  readonly #registry: ReadonlyMap<string, DispatchMethod>;
  readonly #active = new Map<string, ActiveOperation>();
  readonly #limits: TransportLimits;
  readonly #executionTimeoutMs: number;
  readonly #budget: ExecutionBudget | undefined;
  readonly #onClose: (() => void) | undefined;
  #closed = false;

  constructor(
    port: MessagePort,
    registry: ReadonlyMap<string, DispatchMethod>,
    options: KernelOptions,
    budget?: ExecutionBudget,
    onClose?: () => void,
  ) {
    this.#onClose = onClose;
    this.#budget = budget;
    this.#limits = resolveTransportLimits(options);

    this.#executionTimeoutMs = boundedInteger(
      options.executionTimeoutMs ?? 30_000,
      2_147_483_647,
      "executionTimeoutMs",
    );

    this.#kernelPort = port;
    this.#registry = registry;
    port.addEventListener("message", this.#receive);
    port.addEventListener("messageerror", this.#receiveError);
    port.start();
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
    this.#onClose?.();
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
  // records until settlement so an explicit shutdown can still await them.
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
    // The attached Kernel exposes a fixed, synchronous readiness probe. Keep it
    // independent of the realm business budget; custom contracts have no shared budget.
    const budget = method === "runtime.ping" ? undefined : this.#budget;
    if (this.#active.size >= this.#limits.maxInFlight || (budget && budget.active >= budget.maxInFlight)) {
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
      budget,
      completion: Promise.resolve().then(() => this.#execute(id, operation, parsedInput.data, activeOperation)),
    };

    if (budget) {
      budget.active += 1;
    }
    this.#active.set(id, activeOperation);
    void activeOperation.completion;
  };

  async #execute(id: string, operation: DispatchMethod, input: unknown, activeOperation: ActiveOperation) {
    const { controller, deadline, budget } = activeOperation;
    try {
      if (controller.signal.aborted) {
        return;
      }
      const output = await operation.invoke(input, { signal: controller.signal });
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
        if (budget) {
          budget.active -= 1;
        }
      }
    }
  }

  readonly #receiveError = () => this.close();
}

export function attachDispatcher(
  port: MessagePort,
  registry: ReadonlyMap<string, DispatchMethod>,
  options: KernelOptions,
  budget?: ExecutionBudget,
  onClose?: () => void,
): KernelExecution {
  const dispatcher = new KernelDispatcher(port, registry, options, budget, onClose);

  return {
    close: () => dispatcher.close(),
    shutdown: () => dispatcher.shutdown(),
  };
}

export function createDispatcher(
  registry: ReadonlyMap<string, DispatchMethod>,
  options: KernelOptions,
): KernelConnection {
  const { port1, port2 } = new MessageChannel();

  try {
    return { port: port2, ...attachDispatcher(port1, registry, options) };
  } catch (error) {
    port1.close();
    port2.close();
    throw error;
  }
}
