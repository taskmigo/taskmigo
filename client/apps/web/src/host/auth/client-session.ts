"use client";

import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { useCallback, useEffect } from "react";
import { WorkspaceRequestError } from "#/host/api/workspace-api.ts";
import { signInPath } from "./navigation";

export function recoverExpiredSession(
  error: unknown,
  client: QueryClient,
  pathname: string,
  navigate: (url: string) => void,
) {
  if (!(error instanceof WorkspaceRequestError) || error.status !== 401) {
    return false;
  }
  client.clear();
  navigate(signInPath(pathname));

  return true;
}

export function useSessionRecovery() {
  const client = useQueryClient();
  const pathname = usePathname();

  return useCallback(
    (error: unknown) => recoverExpiredSession(error, client, pathname, (url) => globalThis.location.replace(url)),
    [client, pathname],
  );
}

export function useSessionFailure(error: Error | null) {
  const recoverSession = useSessionRecovery();

  useEffect(() => {
    recoverSession(error);
  }, [error, recoverSession]);
}
