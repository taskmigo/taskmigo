"use client";

import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";
import { signInPath } from "#/internal/shared/auth-navigation.ts";
import { useHostShutdown } from "#/internal/runtime/connection/connection-context.ts";

const recoveringClients = new WeakSet<QueryClient>();

export function recoverExpiredSession(
  error: unknown,
  client: QueryClient,
  returnTo: string,
  navigate: (url: string) => void,
  close?: () => void,
) {
  if (!(error instanceof SdkRequestError) || error.status !== 401) {
    return false;
  }
  if (recoveringClients.has(client)) {
    return true;
  }
  recoveringClients.add(client);
  close?.();
  client.clear();
  navigate(signInPath(returnTo));

  return true;
}

export function useSessionRecovery() {
  const client = useQueryClient();
  const close = useHostShutdown();

  return useCallback(
    (error: unknown) =>
      recoverExpiredSession(
        error,
        client,
        globalThis.location.pathname + globalThis.location.search,
        (url) => globalThis.location.replace(url),
        close,
      ),
    [client, close],
  );
}
