import * as diagnostics from "@taskmigo/protocol/debug";
import { attachKernel, LocalLanguageWorker, type KernelExecution } from "@taskmigo/kernel";
import { isWorkerControlMessage, type KernelAttachedMessage } from "#/internal/runtime/connection/worker-control.ts";

const rpcDebug =
  // oxlint-disable-next-line unicorn/no-null -- Turbopack retains optional calls with undefined.
  process.env.NODE_ENV === "production" && process.env["TASKMIGO_RPC_DIAGNOSTICS"] !== "1" ? null : diagnostics;

const scope = globalThis as unknown as {
  addEventListener(type: "message", listener: (event: MessageEvent<unknown>) => void): void;
  postMessage(message: KernelAttachedMessage): void;
};

const language = new LocalLanguageWorker(
  // Static worker entry point for Next.js and Vite.
  // eslint-disable-next-line unicorn/relative-url-style
  () => new Worker(new URL("./language.worker.ts", import.meta.url), { type: "module", name: "Language" }),
);

const connections = new Map<number, KernelExecution>();

scope.addEventListener("message", (event) => {
  if (isWorkerControlMessage(event.data)) {
    const {
      method,
      params: { id },
    } = event.data;

    if (method === "kernel.connect" && event.ports.length === 1 && !connections.has(id)) {
      const port = event.ports[0];
      if (port) {
        connections.set(id, attachKernel(port, rpcDebug?.workerOptions(id, event.data.params.debug), language));
        scope.postMessage({ jsonrpc: "2.0", method: "kernel.attached", params: { id } });

        return;
      }
    }
    if (method === "kernel.disconnect" && event.ports.length === 0) {
      const connection = connections.get(id);

      connections.delete(id);
      connection?.close();
    }
  }
  for (const port of event.ports) {
    port.close();
  }
});
