"use client";

import { useCallback, useSyncExternalStore } from "react";

/** Whether a media query matches; the server and the first client render assume `serverValue`. */
export function useMediaQuery(query: string, serverValue = false): boolean {
  const subscribe = useCallback(
    (notify: () => void) => {
      const media = globalThis.matchMedia?.(query);
      media?.addEventListener("change", notify);

      return () => media?.removeEventListener("change", notify);
    },
    [query],
  );

  return useSyncExternalStore(
    subscribe,
    () => globalThis.matchMedia?.(query).matches ?? false,
    () => serverValue,
  );
}
