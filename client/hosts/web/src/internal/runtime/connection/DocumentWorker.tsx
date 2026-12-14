"use client";

import { useEffect, type ReactNode } from "react";
import { getDocumentWorker } from "#/internal/runtime/connection/document-worker.ts";

/** Warm the document execution realm after mount without tying it to authentication. */
export function DocumentWorker({ children }: { children: ReactNode }) {
  useEffect(() => {
    try {
      getDocumentWorker();
    } catch {
      // Public pages remain usable; authenticated connection startup retries
      // creation and exposes its existing recoverable failure state.
    }
  }, []);

  return children;
}
