"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { createAppQueryClient } from "./query-client";
import { recoverExpiredSession } from "#/internal/runtime/session/session-recovery.ts";
import { useHostShutdown } from "#/internal/runtime/connection/connection-context.ts";

export function QueryProvider({ children }: { children: ReactNode }) {
  const close = useHostShutdown();

  const [client] = useState(() =>
    createAppQueryClient((error, queryClient) => {
      recoverExpiredSession(
        error,
        queryClient,
        globalThis.location.pathname + globalThis.location.search,
        (url) => globalThis.location.replace(url),
        close,
      );
    }),
  );

  useEffect(() => {
    function restore(event: PageTransitionEvent) {
      if (event.persisted) {
        client.clear();
        globalThis.location.reload();
      }
    }

    window.addEventListener("pageshow", restore);

    return () => window.removeEventListener("pageshow", restore);
  }, [client]);

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
