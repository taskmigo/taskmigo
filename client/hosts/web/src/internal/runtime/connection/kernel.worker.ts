import { connectKernel } from "@taskmigo/kernel";

// The host owns deployment and the Kernel remains independent of its execution realm.
const scope = globalThis as unknown as {
  postMessage(message: unknown, transfer?: Transferable[]): void;
  addEventListener(type: "message", listener: (event: MessageEvent<unknown>) => void): void;
  close(): void;
};

const kernel = connectKernel();

let shuttingDown = false;

async function shutdown() {
  await kernel.shutdown();
  scope.postMessage("kernel.closed");
  scope.close();
}

scope.addEventListener("message", (event) => {
  if (event.data === "kernel.shutdown" && !shuttingDown) {
    shuttingDown = true;
    void shutdown();
  }
});

scope.postMessage("kernel.connected", [kernel.port]);
