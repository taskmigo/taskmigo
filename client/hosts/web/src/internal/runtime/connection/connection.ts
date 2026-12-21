"use client";

import type { SdkClient } from "@taskmigo/sdk";
import { getDocumentWorker } from "#/internal/runtime/connection/document-worker.ts";
import { connectWorker } from "#/internal/runtime/connection/worker-connection.ts";

export type Snapshot =
  | { readonly status: "connecting" }
  | { readonly status: "ready"; readonly sdk: SdkClient }
  | { readonly status: "failed" };

const connecting: Snapshot = { status: "connecting" };
const failed: Snapshot = { status: "failed" };

/** Create a pure external store; only browser subscription opens a connection. */
export function createHostConnection() {
  let connection: ReturnType<typeof connectWorker> | undefined;
  let snapshot: Snapshot = connecting;
  const listeners = new Set<() => void>();

  function publish(next: Snapshot) {
    if (snapshot === next) {
      return;
    }
    snapshot = next;
    for (const listener of listeners) {
      listener();
    }
  }

  function close() {
    // Keep the current tree mounted until native form submission or navigation completes.
    connection?.close();
  }

  function restore(event: PageTransitionEvent) {
    if (event.persisted) {
      close();
      publish(connecting);
    }
  }

  return {
    getSnapshot: () => snapshot,
    getServerSnapshot: () => connecting,
    subscribe(listener: () => void) {
      const first = listeners.size === 0;

      listeners.add(listener);
      if (first) {
        try {
          connection = connectWorker(
            getDocumentWorker(),
            (sdk) => publish({ status: "ready", sdk }),
            () => publish(failed),
          );
        } catch {
          publish(failed);
        }
        window.addEventListener("pageshow", restore);
      }

      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
          close();
          connection = undefined;
          publish(connecting);
          window.removeEventListener("pageshow", restore);
        }
      };
    },
    close,
  };
}
