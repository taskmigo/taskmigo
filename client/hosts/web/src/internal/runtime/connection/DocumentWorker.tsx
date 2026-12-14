"use client";

import { useEffect, type ReactNode } from "react";
import { getDocumentWorker } from "./document-worker";
import { watchRuntimeRevision } from "./dev-runtime-refresh";

export function DocumentWorker({ children, revision }: { children: ReactNode; revision: string | undefined }) {
  useEffect(() => {
    try {
      getDocumentWorker();
    } catch {
      // Public pages remain usable; authenticated connection startup retries
      // creation and exposes its existing recoverable failure state.
    }
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV === "development") {
      return watchRuntimeRevision(revision);
    }
  }, [revision]);

  return children;
}
