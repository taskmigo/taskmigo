import { createKernelWorker } from "./worker-connection";

let current: Worker | undefined;

// Module state belongs to the document, not an authenticated React subtree.
export function getDocumentWorker(): Worker {
  if (current) {
    return current;
  }
  const worker = createKernelWorker();

  function reset() {
    worker.removeEventListener("error", reset);
    worker.removeEventListener("messageerror", reset);
    if (current === worker) {
      current = undefined;
    }
    worker.terminate();
  }

  worker.addEventListener("error", reset);
  worker.addEventListener("messageerror", reset);
  current = worker;

  return worker;
}
