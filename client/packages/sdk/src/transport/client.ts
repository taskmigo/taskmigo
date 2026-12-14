import {
  isBoundedPayload,
  kernelMessageSchema,
  resolveTransportLimits,
  protocolVersion,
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

interface PendingRequest {
  resolve(response: Response): void;
  reject(error: Error): void;
  cleanup(): void;
}

/** Options for a single SDK call, separate from its business input. */
export interface OperationOptions {
  /** Reject locally and request cooperative cancellation; issued writes may still complete. */
  readonly signal?: AbortSignal;
}

export interface ClientOptions extends TransportLimitOptions {
  /** Local response deadline in milliseconds (default 5000); not an HTTP deadline. */
  readonly timeoutMs?: number;
}

/** Owns request correlation, bounded pending calls and the SDK endpoint of a native channel. */
export class TransportClient {
  readonly #port: MessagePort;
  readonly #timeoutMs: number;
  readonly #limits: TransportLimits;
  readonly #pending = new Map<string, PendingRequest>();
  readonly #terminationListeners = new Set<() => void>();
  #sequence = 0;
  #closed = false;

  constructor(port: MessagePort, options: ClientOptions = {}) {
    const timeoutMs = options.timeoutMs ?? 5000;
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0 || timeoutMs > 2_147_483_647) {
      throw new RangeError("timeoutMs must be a positive finite timer duration");
    }
    this.#limits = resolveTransportLimits(options);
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
    this.#closed = true;
    this.#port.removeEventListener("message", this.#receive);
    this.#port.removeEventListener("messageerror", this.#receiveError);
    this.#port.close();
    for (const request of this.#pending.values()) {
      request.cleanup();
      request.reject(new SdkError(code));
    }
    this.#pending.clear();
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
      this.#port.postMessage({ kind: "event", version: protocolVersion, event: "runtime.disconnect" });
    } finally {
      this.#shutdown("CLOSED");
    }
  }

  readonly #receive = (event: MessageEvent<unknown>) => {
    const parsed = kernelMessageSchema.safeParse(event.data);
    if (!parsed.success) {
      this.#shutdown("INVALID_RESPONSE", true);

      return;
    }
    const message = parsed.data;
    if (message.kind === "event") {
      this.#shutdown("CLOSED", true);

      return;
    }
    this.#takePending(message.id)?.resolve(message);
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
    request.reject(error);
    try {
      this.#port.postMessage({ kind: "cancel", version: protocolVersion, id });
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
    if (!isBoundedPayload(input, this.#limits.maxPayloadBytes)) {
      return Promise.reject(new SdkError("PAYLOAD_LIMIT"));
    }
    this.#sequence += 1;
    const id = String(this.#sequence);

    return new Promise((resolve, reject) => {
      const abort = () => this.#cancel(id, new DOMException("Operation aborted", "AbortError"));

      const timeout = setTimeout(() => this.#cancel(id, new SdkError("TIMEOUT")), this.#timeoutMs);

      this.#pending.set(id, {
        cleanup() {
          clearTimeout(timeout);
          signal?.removeEventListener("abort", abort);
        },
        reject,
        resolve: (response) => {
          if (!response.ok) {
            reject(new SdkError(response.error));

            return;
          }
          if (!isBoundedPayload(response.result, this.#limits.maxPayloadBytes)) {
            reject(new SdkError("PAYLOAD_LIMIT"));

            return;
          }
          const output = contract.output.safeParse(response.result);
          if (output.success) {
            resolve(output.data as MethodOutput<M>);
          } else {
            reject(new SdkError("INVALID_RESPONSE"));
          }
        },
      });

      signal?.addEventListener("abort", abort, { once: true });
      try {
        this.#port.postMessage({ kind: "request", version: protocolVersion, id, method, input });
      } catch {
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
