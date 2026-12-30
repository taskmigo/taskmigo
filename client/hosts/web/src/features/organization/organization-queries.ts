"use client";

import type { SdkClient } from "@taskmigo/sdk";
import { useSDK } from "@taskmigo/sdk-react";
import {
  queryOptions,
  skipToken,
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { refreshProjects } from "#/features/project/project-queries.ts";

const organizationsKey = ["organizations"] as const;

const allKey = [...organizationsKey, "all"] as const;
const availableKey = [...organizationsKey, "available"] as const;

/** The Organizations that the User can open, once there is an SDK. */
export const availableOrganizationsQuery = (sdk: SdkClient | undefined) =>
  queryOptions({
    queryKey: availableKey,
    queryFn: sdk
      ? async ({ signal }) => unwrapSdkResult(await sdk.organizations.available({ signal })).data
      : skipToken,
  });

export const refreshOrganizations = async (client: QueryClient) =>
  Promise.all([allKey, availableKey].map(async (queryKey) => client.invalidateQueries({ queryKey })));

/** Every Organization of the Instance, for those who manage them. */
export function useOrganizations() {
  const sdk = useSDK();

  return useQuery({
    queryKey: allKey,
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.organizations.list({ signal })).data,
  });
}

/** A refused change can mean that somebody else changed the hierarchy, so the list loads again either way. */
export function useChangeOrganization<Input>(change: (sdk: SdkClient, input: Input) => Promise<unknown>) {
  const sdk = useSDK();
  const client = useQueryClient();

  return useMutation({
    mutationFn: async (input: Input) => change(sdk, input),
    // A Project takes its status and the name of its Organization from there.
    onSettled: async () => Promise.all([refreshOrganizations(client), refreshProjects(client)]),
  });
}

export function useOrganizationHistory(id: string, page: number) {
  const sdk = useSDK();

  return useQuery({
    queryKey: [...organizationsKey, id, "history", page],
    gcTime: 0,
    queryFn: async ({ signal }) =>
      unwrapSdkResult(await sdk.organizations.history({ id, page, pageSize: 10 }, { signal })),
  });
}
