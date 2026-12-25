"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ManagedTicketType } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";

/** Changes part of a Ticket Type. `read` returns what the caller shows next, or throws when the answer is not usable. */
export function useUpdateTicketType<Saved>(id: string, read: (updated: ManagedTicketType) => Saved) {
  const client = useQueryClient();
  const sdk = useSDK();

  return useMutation({
    mutationFn: async (patch: Parameters<typeof sdk.ticketTypes.update>[0]["patch"]) =>
      read(unwrapSdkResult(await sdk.ticketTypes.update({ id, patch })).data),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["ticketTypes", id], exact: true });
      void client.invalidateQueries({ queryKey: ["ticketTypes"], exact: true });
    },
  });
}

export function useCreateTicketType() {
  const sdk = useSDK();

  return useMutation({
    mutationFn: async (input: Parameters<typeof sdk.ticketTypes.create>[0]) =>
      unwrapSdkResult(await sdk.ticketTypes.create(input)).data,
  });
}
