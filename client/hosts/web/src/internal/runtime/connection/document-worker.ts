import { globalSingleton } from "@taskmigo/foundation/runtime";
import { createKernelWorker } from "#/internal/runtime/connection/worker-connection.ts";

const DOCUMENT_WORKER = Symbol.for("taskmigo.document.worker");

interface DocumentWorkerState {
  current?: Worker;
}

function getState(): DocumentWorkerState {
  return globalSingleton(DOCUMENT_WORKER, () => ({}));
}

/** Reuse the document Worker across connections and Fast Refresh module evaluation. */
export function getDocumentWorker(): Worker {
  const state = getState();
  if (state.current) {
    return state.current;
  }
  const worker = createKernelWorker();

  function reset() {
    worker.removeEventListener("error", reset);
    worker.removeEventListener("messageerror", reset);
    if (state.current === worker) {
      delete state.current;
    }
    worker.terminate();
  }

  worker.addEventListener("error", reset);
  worker.addEventListener("messageerror", reset);
  state.current = worker;

  return worker;
}
