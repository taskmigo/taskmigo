"use client";

import { useMutation } from "@tanstack/react-query";
import { useSDK } from "@taskmigo/sdk-react";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";

export function useCreateTicket() {
  const sdk = useSDK();

  return useMutation({
    mutationFn: async (input: Parameters<typeof sdk.tickets.create>[0]) =>
      unwrapSdkResult(await sdk.tickets.create(input)),
  });
}

export function useUpdateTicket(id: string) {
  const sdk = useSDK();

  return useMutation({
    mutationFn: async (patch: Parameters<typeof sdk.tickets.update>[0]["patch"]) =>
      unwrapSdkResult(await sdk.tickets.update({ id, patch })),
  });
}
