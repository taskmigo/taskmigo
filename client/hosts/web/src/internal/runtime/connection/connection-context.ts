"use client";

import { createContext, use } from "react";

export const HostShutdownContext = createContext<(() => void) | undefined>(undefined);

export function useHostShutdown() {
  const close = use(HostShutdownContext);
  if (!close) {
    throw new Error("Authenticated host is unavailable");
  }

  return close;
}
