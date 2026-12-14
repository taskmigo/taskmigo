"use client";

import { createContext, use } from "react";

export const HostShutdownContext = createContext<(() => void) | undefined>(undefined);

/** Disconnect the current SDK before native logout or document navigation. */
export function useHostShutdown() {
  const close = use(HostShutdownContext);
  if (!close) {
    throw new Error("Authenticated host is unavailable");
  }

  return close;
}
