"use client";

import type { AccountSettingsChange } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { use } from "react";
import { SharedQueryClientContext } from "#/internal/runtime/organization/shared-query-client.ts";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";

const accountSettingsKey = ["account", "settings"] as const;

export function useAccountSettings() {
  const sdk = useSDK();

  return useQuery(
    {
      queryKey: accountSettingsKey,
      queryFn: async ({ signal }) => unwrapSdkResult(await sdk.accountSettings.get({ signal })).data,
      staleTime: Number.POSITIVE_INFINITY,
      retry: false,
    },
    use(SharedQueryClientContext),
  );
}

export function useChangeAccountSettings() {
  const client = useQueryClient();
  const sdk = useSDK();

  return useMutation({
    mutationKey: accountSettingsKey,
    // One after the other, so that a late answer to an earlier choice cannot replace the later one.
    scope: { id: accountSettingsKey.join("/") },
    mutationFn: async (change: AccountSettingsChange) => unwrapSdkResult(await sdk.accountSettings.change(change)).data,
    // #665: AccountSettingsSync applies the cached settings, so an old copy would undo the change.
    onSuccess: async (settings) => {
      await client.cancelQueries({ queryKey: accountSettingsKey, exact: true });
      client.setQueryData(accountSettingsKey, settings);
    },
    // The account may have stored the change although its answer was lost.
    onError: () => client.invalidateQueries({ queryKey: accountSettingsKey, exact: true }),
  });
}
