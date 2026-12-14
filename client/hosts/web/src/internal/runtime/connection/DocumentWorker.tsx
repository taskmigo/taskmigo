"use client";

import { useEffect, type ReactNode } from "react";
import { getDocumentWorker } from "./document-worker";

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
