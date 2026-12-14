import { attachKernel, type KernelExecution } from "@taskmigo/kernel";
import { isWorkerControlMessage } from "#/internal/runtime/connection/worker-control.ts";

const scope = globalThis as unknown as {
  addEventListener(type: "message", listener: (event: MessageEvent<unknown>) => void): void;
};

const connections = new Map<number, KernelExecution>();

scope.addEventListener("message", (event) => {
  if (isWorkerControlMessage(event.data)) {
    const { kind, id } = event.data;
    if (kind === "kernel.connect" && event.ports.length === 1 && !connections.has(id)) {
      const port = event.ports[0];
      if (port) {
        connections.set(id, attachKernel(port));

        return;
      }
    }
    if (kind === "kernel.disconnect" && event.ports.length === 0) {
      const connection = connections.get(id);

      connections.delete(id);
      connection?.close();
    }
  }
  for (const port of event.ports) {
    port.close();
  }
});
