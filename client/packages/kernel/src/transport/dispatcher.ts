import {
  cancelSchema,
  disconnectSchema,
  emptyInputSchema,
  protocolVersion,
  requestIdSchema,
  requestSchema,
  type MethodContract,
  type RemoteError,
  type Response,
} from "@taskmigo/protocol";

import type { HandlerContext } from "../define-service-handlers";

export interface DispatchMethod {
  readonly contract: MethodContract;
  invoke(input: unknown, context: HandlerContext): unknown;
}

export interface KernelConnection {
  readonly port: MessagePort;
  close(): void;
}

class KernelDispatcher {
  readonly #kernelPort: MessagePort;
  readonly #registry: ReadonlyMap<string, DispatchMethod>;
  readonly #active = new Map<string, AbortController>();
  #closed = false;
  readonly port: MessagePort;

  constructor(registry: ReadonlyMap<string, DispatchMethod>) {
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
    for (const controller of this.#active.values()) {
      controller.abort();
    }
    this.#active.clear();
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
      const controller = this.#active.get(id);

      this.#active.delete(id);
      controller?.abort();

      return;
    }
    const parsed = requestSchema.safeParse(event.data);
    if (!parsed.success) {
      const correlation = requestIdSchema.safeParse(event.data);
      if (correlation.success) {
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
    const parsedInput = (operation.contract.input ?? emptyInputSchema).safeParse(input);
    if (!parsedInput.success) {
      this.#fail(id, "INVALID_REQUEST");

      return;
    }
    const controller = new AbortController();

    this.#active.set(id, controller);
    void this.#execute(id, operation, parsedInput.data, controller);
  };

  async #execute(id: string, operation: DispatchMethod, input: unknown, controller: AbortController) {
    try {
      const output = await operation.invoke(input, { signal: controller.signal });
      if (!controller.signal.aborted) {
        const result = operation.contract.output.parse(output);

        this.#reply({ kind: "response", version: protocolVersion, id, ok: true, result });
      }
    } catch {
      if (!controller.signal.aborted) {
        this.#fail(id, "INTERNAL_ERROR");
      }
    } finally {
      if (this.#active.get(id) === controller) {
        this.#active.delete(id);
      }
    }
  }

  readonly #receiveError = () => this.close();
}

export function createDispatcher(registry: ReadonlyMap<string, DispatchMethod>): KernelConnection {
  const dispatcher = new KernelDispatcher(registry);

  return { port: dispatcher.port, close: () => dispatcher.close() };
}
