import { connectKernel } from "@taskmigo/kernel";

// The host owns deployment and the Kernel remains independent of its execution realm.
const scope = globalThis as unknown as {
  postMessage(message: unknown, transfer?: Transferable[]): void;
  addEventListener(type: "message", listener: (event: MessageEvent<unknown>) => void): void;
  close(): void;
};

const kernel = connectKernel();

scope.addEventListener("message", (event) => {
  if (event.data === "kernel.shutdown") {
    kernel.close();
    scope.postMessage("kernel.closed");
    scope.close();
  }
});

scope.postMessage("kernel.connected", [kernel.port]);
