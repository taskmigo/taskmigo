import * as diagnostics from "@taskmigo/protocol/debug";
import { globalSingleton } from "@taskmigo/foundation/runtime";
import { createClient, type SdkClient } from "@taskmigo/sdk";
import { isKernelAttached, type WorkerControlMessage } from "#/internal/runtime/connection/worker-control.ts";

const rpcDebug =
  // oxlint-disable-next-line unicorn/no-null -- Turbopack retains optional calls with undefined.
  process.env.NODE_ENV === "production" && process.env["TASKMIGO_RPC_DIAGNOSTICS"] !== "1" ? null : diagnostics;

const CONNECTION_SEQUENCE = Symbol.for("taskmigo.document.connection-sequence");

/** Construct a module Worker; the document owner controls its lifetime. */
export function createKernelWorker() {
  // Keep the explicit relative entry point for the Next.js and Vite worker bundlers.
  // eslint-disable-next-line unicorn/relative-url-style
  return new Worker(new URL("./kernel.worker.ts", import.meta.url), { type: "module", name: "Kernel" });
}

/** Connect a fresh SDK port; disconnect never terminates the shared Worker. */
export function connectWorker(
  worker: Worker,
  onReady: (sdk: SdkClient) => void,
  onFailure: () => void,
  /** The Worker is running and has attached this connection to the Kernel. */
  onAttached?: () => void,
) {
  const sequence = globalSingleton(CONNECTION_SEQUENCE, () => ({ value: 0 }));
  const id = ++sequence.value;
  const { port1, port2 } = new MessageChannel();
  const options = rpcDebug?.hostOptions(id);
  const client = createClient(port1, options);
  let closed = false;

  function close() {
    if (closed) {
      return;
    }
    closed = true;
    worker.removeEventListener("error", fail);
    worker.removeEventListener("messageerror", fail);
    worker.removeEventListener("message", attached);
    try {
      client.close();
    } catch {
      // The SDK has already closed its local transport.
    }
    try {
      // Also disconnect through the control channel, including before the Worker
      // has attached the transferred port. Never terminate the execution realm.
      worker.postMessage({
        jsonrpc: "2.0",
        method: "kernel.disconnect",
        params: { id },
      } satisfies WorkerControlMessage);
    } catch {
      // A failed Worker must not prevent native logout submission.
    }
  }

  function fail() {
    if (closed) {
      return;
    }
    rpcDebug?.workerFailure(options);

    close();
    onFailure();
  }

  function attached(event: MessageEvent<unknown>) {
    if (isKernelAttached(event.data, id)) {
      worker.removeEventListener("message", attached);
      onAttached?.();
    }
  }

  async function initialize() {
    try {
      await client.sdk.runtime.ping();
      if (!closed) {
        // The ports are separate, so a late notice must not follow readiness.
        worker.removeEventListener("message", attached);
        onReady(client.sdk);
      }
    } catch {
      fail();
    }
  }

  worker.addEventListener("error", fail);
  worker.addEventListener("messageerror", fail);
  worker.addEventListener("message", attached);
  client.onTerminated(fail);
  try {
    worker.postMessage(
      {
        jsonrpc: "2.0",
        method: "kernel.connect",
        params: rpcDebug?.connectionParameters(id, options) ?? { id },
      } satisfies WorkerControlMessage,
      [port2],
    );

    void initialize();
  } catch {
    port2.close();
    fail();
  }

  return { close };
}
