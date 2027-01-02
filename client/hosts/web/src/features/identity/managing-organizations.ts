"use client";

import { useQuery } from "@tanstack/react-query";
import { useSDK } from "@taskmigo/sdk-react";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";

/** Every Organization of the Instance, for choosing or filtering who manages an account. */
export function useManagingOrganizations() {
  const sdk = useSDK();

  return useQuery({
    queryKey: ["organizations", "managing"],
    gcTime: 0,
    retry: false,
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.organizations.list({ signal })).data,
  });
}
