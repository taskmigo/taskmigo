declare const process: { env: { NODE_ENV: string } };
import { createTrace, hostTrace } from "@taskmigo/protocol";
import { globalSingleton } from "@taskmigo/foundation/runtime";
import { createClient, type SdkClient } from "@taskmigo/sdk";
import type { WorkerControlMessage } from "#/internal/runtime/connection/worker-control.ts";

const CONNECTION_SEQUENCE = Symbol.for("taskmigo.document.connection-sequence");

/** Construct a module Worker; the document owner controls its lifetime. */
export function createKernelWorker() {
  // Keep the explicit relative entry point for the Next.js and Vite worker bundlers.
  // eslint-disable-next-line unicorn/relative-url-style
  return new Worker(new URL("./kernel.worker.ts", import.meta.url), { type: "module", name: "Kernel" });
}

/** Connect a fresh SDK port; disconnect never terminates the shared Worker. */
export function connectWorker(worker: Worker, onReady: (sdk: SdkClient) => void, onFailure: () => void) {
  const sequence = globalSingleton(CONNECTION_SEQUENCE, () => ({ value: 0 }));
  const id = ++sequence.value;
  const { port1, port2 } = new MessageChannel();
  const debug = process.env.NODE_ENV === "production" ? undefined : hostTrace();
  const trace = process.env.NODE_ENV === "production" ? undefined : createTrace(debug, "Main", id);
  const client = createClient(port1, process.env.NODE_ENV === "production" ? {} : { connection: id, debug });
  let closed = false;

  function close() {
    if (closed) {
      return;
    }
    closed = true;
    worker.removeEventListener("error", fail);
    worker.removeEventListener("messageerror", fail);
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
    if (process.env.NODE_ENV !== "production") {
      trace?.("close", "kernel.connect", undefined, "WORKER_FAILURE");
    }
    close();
    onFailure();
  }

  async function initialize() {
    try {
      await client.sdk.runtime.ping();
      if (!closed) {
        onReady(client.sdk);
      }
    } catch {
      fail();
    }
  }

  worker.addEventListener("error", fail);
  worker.addEventListener("messageerror", fail);
  client.onTerminated(fail);
  try {
    worker.postMessage(
      {
        jsonrpc: "2.0",
        method: "kernel.connect",
        params: process.env.NODE_ENV !== "production" && debug ? { id, debug } : { id },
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
