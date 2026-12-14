import { createClient, type SdkClient } from "@taskmigo/sdk";

const startupTimeoutMs = 10_000;
const shutdownTimeoutMs = 1000;

export function createKernelWorker() {
  // Keep the explicit relative entry point for the Next.js and Vite worker bundlers.
  // eslint-disable-next-line unicorn/relative-url-style
  return new Worker(new URL("./kernel.worker.ts", import.meta.url), { type: "module" });
}

export function connectWorker(worker: Worker, onReady: (sdk: SdkClient) => void, onFailure: () => void) {
  let state: "starting" | "ready" | "closing" | "closed" = "starting";
  let client: ReturnType<typeof createClient> | undefined;
  let shutdownTimer: ReturnType<typeof setTimeout> | undefined;
  const startupTimer = setTimeout(fail, startupTimeoutMs);

  function dispose(force: boolean) {
    if (state === "closed") {
      return;
    }
    state = "closed";
    clearTimeout(startupTimer);
    clearTimeout(shutdownTimer);
    worker.removeEventListener("message", receive);
    worker.removeEventListener("error", fail);
    worker.removeEventListener("messageerror", fail);
    try {
      client?.close();
    } finally {
      if (force) {
        worker.terminate();
      }
    }
  }

  function fail() {
    if (state === "closed") {
      return;
    }
    const notify = state !== "closing";

    dispose(true);
    if (notify) {
      onFailure();
    }
  }

  async function initialize(port: MessagePort) {
    try {
      client = createClient(port);
      client.onTerminated(fail);
      await client.sdk.runtime.ping();
      if (state !== "starting") {
        return;
      }
      state = "ready";
      clearTimeout(startupTimer);
      onReady(client.sdk);
    } catch {
      port.close();
      // A local close also rejects the readiness ping. Preserve the shutdown handshake.
      if (state !== "closing") {
        fail();
      }
    }
  }

  function receive(event: MessageEvent<unknown>) {
    const port = event.ports[0];

    if (state === "starting" && !client && event.data === "kernel.connected" && port && event.ports.length === 1) {
      void initialize(port);

      return;
    }
    for (const extraPort of event.ports) {
      extraPort.close();
    }
    if (state === "closing" && event.data === "kernel.closed") {
      dispose(false);
    } else if (state !== "closing") {
      fail();
    }
  }

  worker.addEventListener("message", receive);
  worker.addEventListener("error", fail);
  worker.addEventListener("messageerror", fail);

  return {
    close() {
      if (state === "closed" || state === "closing") {
        return;
      }
      state = "closing";
      clearTimeout(startupTimer);
      try {
        // Reject callers immediately, then give the Kernel a bounded opportunity to abort work.
        client?.close();
        worker.postMessage("kernel.shutdown");
        shutdownTimer = setTimeout(() => dispose(true), shutdownTimeoutMs);
      } catch {
        dispose(true);
      }
    },
  };
}
