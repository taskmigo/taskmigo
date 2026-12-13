"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { requestWorkspace, type ApiEnvelope, WorkspaceRequestError } from "./api";

type Result = { key: string; value: ApiEnvelope } | { key: string; error: string };

export function useResource(path: string) {
  const router = useRouter();
  const pathname = usePathname();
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
          if (error instanceof WorkspaceRequestError && error.status === 401) {
            router.replace("/api/auth/login?returnTo=" + encodeURIComponent(pathname));

            return;
          }
          setResult({ key, error: error instanceof Error ? error.message : "Unable to load this resource." });
        }
      });

    return () => controller.abort();
  }, [path, key, pathname, router]);

  const current = result?.key === key ? result : undefined;

  return { current, retry: () => setRevision((value) => value + 1) };
}
