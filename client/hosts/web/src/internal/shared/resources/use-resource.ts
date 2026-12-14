"use client";

import { useEffect, useState } from "react";
import { requestWorkspace, type ApiEnvelope } from "./workspace-api";
import { useSessionRecovery } from "#/internal/runtime/session/session-recovery.ts";

type Result = { key: string; value: ApiEnvelope } | { key: string; error: string };

export function useResource(path: string) {
  const recoverSession = useSessionRecovery();
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<Result>();
  const key = path + ":" + revision;

  useEffect(() => {
    const controller = new AbortController();

    requestWorkspace(path, { signal: controller.signal })
      .then((value) => {
        if (!controller.signal.aborted) {
          setResult({ key, value });
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          if (recoverSession(error)) {
            return;
          }
          setResult({ key, error: error instanceof Error ? error.message : "Unable to load this resource." });
        }
      });

    return () => controller.abort();
  }, [path, key, recoverSession]);

  const current = result?.key === key ? result : undefined;

  return { current, retry: () => setRevision((value) => value + 1) };
}
