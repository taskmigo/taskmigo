"use client";

import type { AccountSettingsChange } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";

const accountSettingsKey = ["account", "settings"] as const;

export function useAccountSettings() {
  const sdk = useSDK();

  return useQuery({
    queryKey: accountSettingsKey,
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.accountSettings.get({ signal })).data,
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  });
}

export function useChangeAccountSettings() {
  const client = useQueryClient();
  const sdk = useSDK();

  return useMutation({
    mutationFn: async (change: AccountSettingsChange) => unwrapSdkResult(await sdk.accountSettings.change(change)).data,
    // #665: AccountSettingsSync applies the cached settings, so an old copy would undo the change.
    onSuccess: async (settings) => {
      await client.cancelQueries({ queryKey: accountSettingsKey, exact: true });
      client.setQueryData(accountSettingsKey, settings);
    },
  });
}
