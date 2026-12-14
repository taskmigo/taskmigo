"use client";

import { connectKernel } from "@taskmigo/kernel";
import { createClient, type SdkClient } from "@taskmigo/sdk";

function connect() {
  const kernel = connectKernel();

  const client = createClient(kernel.port);

  return {
    sdk: client.sdk,
    close() {
      client.close();
      kernel.close();
    },
  };
}

// A pure store factory: no ports are created during server rendering or React render.
export function createHostConnection() {
  let connection: ReturnType<typeof connect> | undefined;
  const listeners = new Set<() => void>();

  function close() {
    connection?.close();
  }

  function restore(event: PageTransitionEvent) {
    if (event.persisted) {
      close();
    }
  }

  return {
    getSnapshot: () => connection?.sdk,
    getServerSnapshot(): SdkClient | undefined {
      return;
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      if (!connection) {
        connection = connect();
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
