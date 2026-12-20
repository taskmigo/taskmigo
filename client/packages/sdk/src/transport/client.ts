declare const process: { env: { NODE_ENV: string } };
import {
  createTrace,
  type TraceOptions,
  type RpcTrace,
  type LanguageMessage,
  wirePayload,
  isBoundedPayload,
  kernelMessageSchema,
  notification,
  resolveTransportLimits,
  contractVersion,
  type MethodContract,
  type MethodInput,
  type MethodOutput,
  type RemoteError,
  type Response,
  type TransportLimitOptions,
  type TransportLimits,
} from "@taskmigo/protocol";

export type SdkErrorCode = RemoteError | "CLOSED" | "TIMEOUT" | "INVALID_RESPONSE" | "TRANSPORT_ERROR";

/** Transport or remote dispatch failure; TIMEOUT does not prove that a mutation failed. */
export class SdkError extends Error {
  constructor(readonly code: SdkErrorCode) {
    super(code);
    this.name = "SdkError";
  }
}

export type Listener = (message: LanguageMessage | null) => void;
interface PendingRequest {
  readonly method?: string;
  readonly started?: number | undefined;
  resolve(response: Response): void;
  reject(error: Error): void;
  cleanup(): void;
}

/** Options for a single SDK call, separate from its business input. */
export interface OperationOptions {
  /** Reject locally and request cooperative cancellation; issued writes may still complete. */
  readonly signal?: AbortSignal;
}

export interface ClientOptions extends TransportLimitOptions, TraceOptions {
  /** Local response deadline in milliseconds (default 5000); not an HTTP deadline. */
  readonly timeoutMs?: number;
}

// Keep diagnostics out of production instances, including field initialization.
const traces = process.env.NODE_ENV === "production" ? undefined : new WeakMap<TransportClient, RpcTrace>();

/** Owns request correlation, bounded pending calls and the SDK endpoint of a native channel. */
export class TransportClient {
  readonly #port: MessagePort;
  readonly #timeoutMs: number;
  readonly #limits: TransportLimits;
  readonly #pending = new Map<string, PendingRequest>();
  readonly #terminationListeners = new Set<() => void>();
  readonly #subscriptions = new Map<string, Listener>();
  subscribe(session: string, listener: Listener, signal: AbortSignal) {
    signal.throwIfAborted();
    if (this.#closed || this.#subscriptions.size >= 4 || this.#subscriptions.has(session)) {
      throw new SdkError("RESOURCE_LIMIT");
    }
    this.#subscriptions.set(session, listener);

    signal.addEventListener(
      "abort",
      () => {
        if (this.#subscriptions.get(session) === listener) {
          this.#subscriptions.delete(session);
        }
      },
      { once: true },
    );
  }
  #sequence = 0;
  #closed = false;

  constructor(port: MessagePort, options: ClientOptions = {}) {
    const timeoutMs = options.timeoutMs ?? 5000;
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0 || timeoutMs > 2_147_483_647) {
      throw new RangeError("timeoutMs must be a positive finite timer duration");
    }
    this.#limits = resolveTransportLimits(options);
    if (process.env.NODE_ENV !== "production") {
      const trace = createTrace(options.debug, "Main", options.connection ?? 0);

      if (trace) {
        traces?.set(this, trace);
        trace("open");
      }
    }
    this.#port = port;
    this.#timeoutMs = timeoutMs;
    port.addEventListener("message", this.#receive);
    port.addEventListener("messageerror", this.#receiveError);
    port.start();
  }

  #shutdown(code: SdkErrorCode, notifyTermination = false) {
    if (this.#closed) {
      return;
    }
    if (process.env.NODE_ENV !== "production") {
      traces?.get(this)?.("close", undefined, undefined, code === "CLOSED" ? "ok" : code);
    }
    this.#closed = true;
    this.#port.removeEventListener("message", this.#receive);
    this.#port.removeEventListener("messageerror", this.#receiveError);
    this.#port.close();
    for (const request of this.#pending.values()) {
      request.cleanup();
      request.reject(new SdkError(code));
    }
    this.#pending.clear();
    for (const listener of this.#subscriptions.values()) {
      // oxlint-disable-next-line unicorn/no-null -- JSON-RPC requires an explicit null value.
      listener(null);
    }
    this.#subscriptions.clear();
    const listeners = notifyTermination ? [...this.#terminationListeners] : [];

    this.#terminationListeners.clear();
    for (const listener of listeners) {
      listener();
    }
  }

  close(): void {
    if (this.#closed) {
      return;
    }
    try {
      this.#port.postMessage(notification("runtime.disconnect"));
    } finally {
      this.#shutdown("CLOSED");
    }
  }

  readonly #receive = (event: MessageEvent<unknown>) => {
    if (event.ports.length > 0) {
      for (const port of event.ports) {
        port.close();
      }
      this.#shutdown("INVALID_RESPONSE", true);

      return;
    }
    const parsed = kernelMessageSchema.safeParse(event.data);
    if (!parsed.success) {
      this.#shutdown("INVALID_RESPONSE", true);

      return;
    }
    const message = parsed.data;
    if ("params" in message) {
      const { session, message: payload } = message.params;
      if (process.env.NODE_ENV !== "production") {
        traces?.get(this)?.("receive", message.method);
      }
      const listener = this.#subscriptions.get(session);
      if (listener) {
        if (payload === null) {
          this.#subscriptions.delete(session);
        }
        listener(payload);
        if (payload && !this.#closed) {
          this.#port.postMessage({ ...notification("language.ack"), params: { session } });
        }
      }

      return;
    }
    if ("method" in message) {
      this.#shutdown("CLOSED", true);

      return;
    }
    if (typeof message.id === "string") {
      const pending = this.#takePending(message.id);

      if (process.env.NODE_ENV !== "production") {
        const outcome = pending ? "ok" : "late";

        traces?.get(this)?.(
          "receive.response",
          pending?.method,
          message.id,
          "error" in message ? message.error.message : outcome,
          pending?.started,
          undefined,
          "result" in message ? message.result : undefined,
        );
      }

      pending?.resolve(message);
    }
  };

  readonly #receiveError = () => {
    this.#shutdown("TRANSPORT_ERROR", true);
  };

  #takePending(id: string) {
    const request = this.#pending.get(id);
    if (request) {
      this.#pending.delete(id);
      request.cleanup();
    }

    return request;
  }

  #cancel(id: string, error: Error) {
    const request = this.#takePending(id);
    if (!request) {
      return;
    }

    if (process.env.NODE_ENV !== "production") {
      traces?.get(this)?.(
        "send.cancel",
        request.method,
        id,
        error instanceof SdkError ? error.code : "CANCELLED",
        request.started,
      );
    }

    request.reject(error);
    try {
      this.#port.postMessage({ jsonrpc: "2.0", method: "$/cancelRequest", params: { id } });
    } catch {
      // Cancellation is best effort if the transport has already failed.
    }
  }

  call<M extends MethodContract>(
    method: string,
    contract: M,
    input: MethodInput<M>,
    options: OperationOptions = {},
  ): Promise<MethodOutput<M>> {
    if (this.#closed) {
      return Promise.reject(new SdkError("CLOSED"));
    }
    const { signal } = options;
    if (signal?.aborted) {
      return Promise.reject(new DOMException("Operation aborted", "AbortError"));
    }
    if (this.#pending.size >= this.#limits.maxInFlight) {
      return Promise.reject(new SdkError("RESOURCE_LIMIT"));
    }
    const payload = wirePayload(input, this.#limits.maxPayloadBytes);
    if (payload === undefined) {
      return Promise.reject(new SdkError("PAYLOAD_LIMIT"));
    }
    this.#sequence += 1;
    const id = String(this.#sequence);

    return new Promise((resolve, reject) => {
      const abort = () => this.#cancel(id, new DOMException("Operation aborted", "AbortError"));

      const timeout = setTimeout(() => this.#cancel(id, new SdkError("TIMEOUT")), this.#timeoutMs);

      this.#pending.set(id, {
        ...(process.env.NODE_ENV !== "production" && traces?.get(this) ? { method, started: performance.now() } : {}),
        cleanup() {
          clearTimeout(timeout);
          signal?.removeEventListener("abort", abort);
        },
        reject,
        resolve: (response) => {
          if ("error" in response) {
            reject(
              new SdkError(response.error.message === "INVALID_PARAMS" ? "INVALID_REQUEST" : response.error.message),
            );

            return;
          }
          if (!isBoundedPayload(response.result, this.#limits.maxPayloadBytes)) {
            reject(new SdkError("PAYLOAD_LIMIT"));

            return;
          }

          const output = contract.output.safeParse(
            response.result === null && contract.output.type === "undefined" ? undefined : response.result,
          );

          if (output.success) {
            resolve(output.data as MethodOutput<M>);
          } else {
            if (process.env.NODE_ENV !== "production") {
              traces?.get(this)?.("output", method, id, "INVALID_RESPONSE");
            }
            reject(new SdkError("INVALID_RESPONSE"));
          }
        },
      });

      signal?.addEventListener("abort", abort, { once: true });
      try {
        if (process.env.NODE_ENV !== "production") {
          traces?.get(this)?.("send", method, id);
        }
        this.#port.postMessage({ jsonrpc: "2.0", id, method, params: { version: contractVersion, input: payload } });
      } catch (error) {
        if (process.env.NODE_ENV !== "production") {
          traces?.get(this)?.("send", method, id, "TRANSPORT_ERROR", undefined, error);
        }
        this.#takePending(id)?.reject(new SdkError("TRANSPORT_ERROR"));
      }
    });
  }

  onTerminated(listener: () => void): () => void {
    if (!this.#closed) {
      this.#terminationListeners.add(listener);
    }

    return () => {
      this.#terminationListeners.delete(listener);
    };
  }
}
