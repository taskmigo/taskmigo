"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { createAppQueryClient } from "./query-client";

export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(createAppQueryClient);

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
