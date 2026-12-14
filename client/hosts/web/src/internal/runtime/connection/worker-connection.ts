import { createClient, type SdkClient } from "@taskmigo/sdk";

let nextConnectionId = 0;

export function createKernelWorker() {
  // Keep the explicit relative entry point for the Next.js and Vite worker bundlers.
  // eslint-disable-next-line unicorn/relative-url-style
  return new Worker(new URL("./kernel.worker.ts", import.meta.url), { type: "module" });
}

export function connectWorker(worker: Worker, onReady: (sdk: SdkClient) => void, onFailure: () => void) {
  const id = ++nextConnectionId;
  const { port1, port2 } = new MessageChannel();
  const client = createClient(port1);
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
      worker.postMessage({ kind: "kernel.disconnect", id });
    } catch {
      // A failed Worker must not prevent native logout submission.
    }
  }

  function fail() {
    if (closed) {
      return;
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
    worker.postMessage({ kind: "kernel.connect", id }, [port2]);
    void initialize();
  } catch {
    port2.close();
    fail();
  }

  return { close };
}
