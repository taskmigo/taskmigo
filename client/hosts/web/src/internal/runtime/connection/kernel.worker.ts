import { attachKernel, type KernelExecution } from "@taskmigo/kernel";

const scope = globalThis as unknown as {
  addEventListener(type: "message", listener: (event: MessageEvent<unknown>) => void): void;
};

const connections = new Map<number, KernelExecution>();

scope.addEventListener("message", (event) => {
  const message = event.data;
  if (typeof message === "object" && message !== null && "kind" in message && "id" in message) {
    const { kind, id } = message;
    if (typeof id === "number" && Number.isSafeInteger(id) && id > 0) {
      if (kind === "kernel.connect" && event.ports.length === 1 && !connections.has(id)) {
        const port = event.ports[0];
        if (port) {
          connections.set(id, attachKernel(port));

          return;
        }
      }
      if (kind === "kernel.disconnect") {
        const connection = connections.get(id);

        connections.delete(id);
        connection?.close();
      }
    }
  }
  for (const port of event.ports) {
    port.close();
  }
});
