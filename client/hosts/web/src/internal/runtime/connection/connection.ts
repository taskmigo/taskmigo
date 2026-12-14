"use client";

import type { SdkClient } from "@taskmigo/sdk";
import { connectWorker } from "./worker-connection";

type Snapshot =
  | { readonly status: "connecting" }
  | { readonly status: "ready"; readonly sdk: SdkClient }
  | { readonly status: "failed" };

const connecting: Snapshot = { status: "connecting" };
const failed: Snapshot = { status: "failed" };

// A pure store factory: no workers or ports are created during server rendering or React render.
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
    connection?.close();
    publish(connecting);
  }

  function restore(event: PageTransitionEvent) {
    if (event.persisted) {
      close();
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
            new Worker(new URL("./kernel.worker.ts", import.meta.url), { type: "module" }),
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
          window.removeEventListener("pageshow", restore);
        }
      };
    },
    close,
  };
}
