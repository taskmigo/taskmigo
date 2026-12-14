"use client";

import { useEffect } from "react";
import { getDocumentWorker } from "./document-worker";

export function DocumentWorker() {
  useEffect(() => {
    try {
      getDocumentWorker();
    } catch {
      // Public pages remain usable; authenticated connection startup retries
      // creation and exposes its existing recoverable failure state.
    }
  }, []);

  return null;
}
