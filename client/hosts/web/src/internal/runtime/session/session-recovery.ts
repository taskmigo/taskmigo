"use client";

import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { useCallback, useEffect } from "react";
import { WorkspaceRequestError } from "#/internal/shared/resources/workspace-api.ts";
import { signInPath } from "#/internal/shared/auth-navigation.ts";
import { useHostShutdown } from "#/internal/runtime/connection/connection-context.ts";

export function recoverExpiredSession(
  error: unknown,
  client: QueryClient,
  pathname: string,
  navigate: (url: string) => void,
  close?: () => void,
) {
  if (!(error instanceof WorkspaceRequestError) || error.status !== 401) {
    return false;
  }
  close?.();
  client.clear();
  navigate(signInPath(pathname));

  return true;
}

export function useSessionRecovery() {
  const client = useQueryClient();
  const pathname = usePathname();
  const close = useHostShutdown();

  return useCallback(
    (error: unknown) =>
      recoverExpiredSession(error, client, pathname, (url) => globalThis.location.replace(url), close),
    [client, pathname, close],
  );
}

export function useSessionFailure(error: Error | null) {
  const recoverSession = useSessionRecovery();

  useEffect(() => {
    recoverSession(error);
  }, [error, recoverSession]);
}
