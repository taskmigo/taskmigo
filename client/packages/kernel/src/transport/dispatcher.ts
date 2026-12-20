declare const process: { env: { NODE_ENV: string } };
import {
  boundedInteger,
  createTrace,
  type TraceOptions,
  type RpcTrace,
  languageAck,
  failure,
  notification,
  parametersSchema,
  cancelSchema,
  disconnectSchema,
  emptyInputSchema,
  wirePayload,
  isBoundedPayload,
  contractVersion,
  requestIdSchema,
  requestSchema,
  resolveTransportLimits,
  type MethodContract,
  type RemoteError,
  type Response,
  type TransportLimitOptions,
  type TransportLimits,
} from "@taskmigo/protocol";

import { httpTraces } from "#/transport/http/trace.ts";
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

export interface KernelOptions extends TransportLimitOptions, TraceOptions {
  /** Cooperative handler deadline, in milliseconds. Does not undo committed writes. Defaults to 30 seconds. */
  readonly executionTimeoutMs?: number;
}

interface ExecutionBudget {
  active: number;
  readonly maxInFlight: number;
}

interface ActiveOperation {
  readonly cancel: () => void;
  readonly controller: AbortController;
  readonly deadline: ReturnType<typeof setTimeout>;
  readonly completion: Promise<void>;
  readonly budget: ExecutionBudget | undefined;
}

// oxlint-disable-next-line unicorn/no-null -- JSON-RPC uses null for unknown IDs and void results.
const wireNull = null;

type Id = string | number;
type Reply = (message: Response) => void;
// Keep diagnostics out of production instances, including field initialization.
const traces = process.env.NODE_ENV === "production" ? undefined : new WeakMap<KernelDispatcher, RpcTrace>();

class KernelDispatcher {
  readonly #kernelPort: MessagePort;
  readonly #registry: ReadonlyMap<string, DispatchMethod>;
  readonly #active = new Map<Id | symbol, ActiveOperation>();
  readonly #limits: TransportLimits;
  readonly #executionTimeoutMs: number;
  readonly #budget: ExecutionBudget | undefined;
  readonly #onClose: (() => void) | undefined;
  readonly #ack: ((session: string) => void) | undefined;
  #closed = false;

  constructor(
    port: MessagePort,
    registry: ReadonlyMap<string, DispatchMethod>,
    options: KernelOptions,
    budget?: ExecutionBudget,
    onClose?: () => void,
    ack?: (session: string) => void,
  ) {
    this.#onClose = onClose;
    this.#ack = ack;
    if (process.env.NODE_ENV !== "production") {
      const trace = createTrace(options.debug, "Kernel", options.connection ?? 0);

      if (trace) {
        traces?.set(this, trace);
        trace("open");
      }
    }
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
    if (process.env.NODE_ENV !== "production") {
      traces?.get(this)?.("close");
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
      this.#kernelPort.postMessage(notification("runtime.terminated"));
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

  readonly #receive = (event: MessageEvent<unknown>) => {
    const data = event.data;

    const send = (message?: Response | Response[]) => {
      if (message && !this.#closed) {
        this.#kernelPort.postMessage(message);
      }
    };

    if (event.ports.length > 0) {
      for (const port of event.ports) {
        port.close();
      }

      send(failure(wireNull, "INVALID_REQUEST"));

      return;
    }
    if (!Array.isArray(data)) {
      this.#dispatch(data, send);

      return;
    }
    if (data.length === 0) {
      send(failure(wireNull, "INVALID_REQUEST"));

      return;
    }
    if (data.length > 16 || !isBoundedPayload(data, this.#limits.maxPayloadBytes)) {
      send(failure(wireNull, "PAYLOAD_LIMIT"));

      return;
    }
    const responses: Response[] = [];
    let remaining = data.length;

    const complete = (response?: Response) => {
      if (response) {
        // Bound the aggregate retained results independently of request size.
        responses.push(response);
        if ("result" in response && !isBoundedPayload(responses, this.#limits.maxPayloadBytes)) {
          responses[responses.length - 1] = failure(response.id, "PAYLOAD_LIMIT");
        }
      }
      remaining--;
      if (!remaining && responses.length > 0) {
        send(responses);
      }
    };

    for (const item of data) {
      this.#dispatch(item, complete);
    }
  };

  #dispatch(data: unknown, complete: (response?: Response) => void) {
    if (this.#closed) {
      return;
    }
    const parsed = requestSchema.safeParse(data);
    if (!parsed.success) {
      if (process.env.NODE_ENV !== "production") {
        traces?.get(this)?.("receive", undefined, undefined, "INVALID_REQUEST");
      }

      const id = requestIdSchema.safeParse(data).data?.id ?? wireNull;
      complete(id !== null && this.#active.has(id) ? undefined : failure(id, "INVALID_REQUEST"));

      return;
    }
    const { id, method, params } = parsed.data;
    const operation = this.#registry.get(method);

    const trace = process.env.NODE_ENV === "production" ? undefined : traces?.get(this);
    const started = trace ? performance.now() : undefined;
    if (process.env.NODE_ENV !== "production") {
      trace?.("receive", operation ? method : undefined, id);
    }
    if (id !== undefined && this.#active.has(id)) {
      complete();

      return;
    }
    if (id === undefined) {
      complete();
      if (disconnectSchema.safeParse(data).success) {
        this.#shutdown();

        return;
      }
      const ack = languageAck.safeParse(data);
      if (ack.success) {
        this.#ack?.(ack.data.params.session);

        return;
      }
      const cancellation = cancelSchema.safeParse(data);
      if (cancellation.success) {
        if (process.env.NODE_ENV !== "production") {
          trace?.("receive.cancel", method, cancellation.data.params.id, "CANCELLED");
        }
        this.#active.get(cancellation.data.params.id)?.cancel();

        return;
      }
    }

    const reply: Reply = (message) => {
      if (id !== undefined) {
        if (process.env.NODE_ENV !== "production") {
          trace?.(
            "send.response",
            operation ? method : undefined,
            id,
            "error" in message ? message.error.message : "ok",
            started,
          );
        }
        complete(message);
      }
    };

    const fail = (error: RemoteError) => reply(failure(id ?? wireNull, error));
    const parameters = parametersSchema.safeParse(params);
    if (!parameters.success) {
      fail(operation ? "INVALID_PARAMS" : "UNKNOWN_METHOD");

      return;
    }
    const { version, input } = parameters.data;
    const key = id ?? Symbol();
    if (version !== contractVersion) {
      fail("UNSUPPORTED_VERSION");

      return;
    }

    if (!operation) {
      fail("UNKNOWN_METHOD");

      return;
    }
    // The attached Kernel exposes a fixed, synchronous readiness probe. Keep it
    // independent of the realm business budget; custom contracts have no shared budget.
    const budget = method === "runtime.ping" ? undefined : this.#budget;
    if (this.#active.size >= this.#limits.maxInFlight || (budget && budget.active >= budget.maxInFlight)) {
      fail("RESOURCE_LIMIT");

      return;
    }
    if (!isBoundedPayload(input, this.#limits.maxPayloadBytes)) {
      fail("PAYLOAD_LIMIT");

      return;
    }
    const parsedInput = (operation.contract.input ?? emptyInputSchema).safeParse(input);
    if (!parsedInput.success) {
      if (process.env.NODE_ENV !== "production") {
        trace?.("input", method, id, "INVALID_PARAMS", started, parsedInput.error);
      }
      fail("INVALID_PARAMS");

      return;
    }
    const controller = new AbortController();

    if (process.env.NODE_ENV !== "production" && trace) {
      httpTraces.set(controller.signal, (phase, outcome, cause) => trace(phase, method, id, outcome, started, cause));
    }

    const deadline = setTimeout(() => {
      if (process.env.NODE_ENV !== "production") {
        httpTraces.get(controller.signal)?.("deadline", "TIMEOUT");
      }
      controller.abort();
      fail("TIMEOUT");
    }, this.#executionTimeoutMs);

    const activeOperation: ActiveOperation = {
      cancel: () => {
        if (!controller.signal.aborted) {
          clearTimeout(deadline);
          controller.abort();
          fail("CANCELLED");
        }
      },
      controller,
      deadline,
      budget,
      completion: Promise.resolve().then(() =>
        this.#execute(key, operation, parsedInput.data, activeOperation, reply, fail),
      ),
    };

    if (budget) {
      budget.active += 1;
    }
    this.#active.set(key, activeOperation);
    void activeOperation.completion;
  }

  async #execute(
    id: Id | symbol,
    operation: DispatchMethod,
    input: unknown,
    activeOperation: ActiveOperation,
    reply: Reply,
    fail: (error: RemoteError) => void,
  ) {
    let phase = "handler";
    let outcome = "ok";
    const { controller, deadline, budget } = activeOperation;
    const report = process.env.NODE_ENV === "production" ? undefined : httpTraces.get(controller.signal);

    try {
      if (controller.signal.aborted) {
        return;
        report?.("start");
      }
      const output = await operation.invoke(input, { signal: controller.signal });
      if (process.env.NODE_ENV !== "production") {
        phase = "output";
      }
      if (!controller.signal.aborted) {
        if (output !== undefined && wirePayload(output, this.#limits.maxPayloadBytes) === undefined) {
          if (process.env.NODE_ENV !== "production") {
            outcome = "PAYLOAD_LIMIT";
          }
          fail("PAYLOAD_LIMIT");

          return;
        }
        const parsed = operation.contract.output.parse(output);

        const result = wirePayload(parsed ?? wireNull, this.#limits.maxPayloadBytes);
        if (result === undefined) {
          if (process.env.NODE_ENV !== "production") {
            outcome = "PAYLOAD_LIMIT";
          }
          fail("PAYLOAD_LIMIT");

          return;
        }

        if (typeof id !== "symbol") {
          reply({ jsonrpc: "2.0", id, result });
        }
      }
    } catch (error) {
      if (process.env.NODE_ENV !== "production") {
        outcome = "INTERNAL_ERROR";
        report?.(phase, outcome, error);
      }
      if (!controller.signal.aborted) {
        fail("INTERNAL_ERROR");
      }
    } finally {
      if (process.env.NODE_ENV !== "production") {
        report?.("settled", controller.signal.aborted ? "aborted" : outcome);
      }
      clearTimeout(deadline);
      if (this.#active.get(id) === activeOperation) {
        this.#active.delete(id);
        if (budget) {
          budget.active -= 1;
        }
      }
    }
  }

  readonly #receiveError = () => {
    if (process.env.NODE_ENV !== "production") {
      traces?.get(this)?.("receive", undefined, undefined, "TRANSPORT_ERROR");
    }
    this.close();
  };
}

export function attachDispatcher(
  port: MessagePort,
  registry: ReadonlyMap<string, DispatchMethod>,
  options: KernelOptions,
  budget?: ExecutionBudget,
  onClose?: () => void,
  ack?: (session: string) => void,
): KernelExecution {
  const dispatcher = new KernelDispatcher(port, registry, options, budget, onClose, ack);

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
