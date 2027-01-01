"use client";

import { useSDK } from "@taskmigo/sdk-react";
import { useQuery } from "@tanstack/react-query";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { refreshInterval } from "./email-model.ts";

export const configurationKey = ["email", "configuration"] as const;
export const testKey = ["email", "test"] as const;

export function useEmailConfiguration() {
  const sdk = useSDK();

  return useQuery({
    queryKey: configurationKey,
    gcTime: 0,
    retry: false,
    // Reload has to fail while offline, not resolve with what is cached and drop what was typed.
    networkMode: "always",
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.email.get({ signal })).data,
  });
}

export function useEmailTest() {
  const sdk = useSDK();

  return useQuery({
    queryKey: testKey,
    gcTime: 0,
    retry: false,
    // A test that cannot be read has to say so, not keep its last state without a word.
    networkMode: "always",
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.email.getTest({ signal })).data,
    refetchInterval: (query) => refreshInterval(query.state.data?.test),
  });
}
