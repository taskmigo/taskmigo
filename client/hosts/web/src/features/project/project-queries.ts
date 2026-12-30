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
import { use } from "react";
import { SharedQueryClientContext } from "#/internal/runtime/organization/shared-query-client.ts";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";

const projectsKey = ["projects"] as const;

/** The Projects that the User can open, in every Organization, once there is an SDK. */
export const availableProjectsQuery = (sdk: SdkClient | undefined) =>
  queryOptions({
    queryKey: [...projectsKey, "available"],
    queryFn: sdk ? async ({ signal }) => unwrapSdkResult(await sdk.projects.available({ signal })).data : skipToken,
  });

export const refreshProjects = async (client: QueryClient) => client.invalidateQueries({ queryKey: projectsKey });

/** Every Project of an Organization, for those who manage them. */
export function useProjects(organizationId: string) {
  const sdk = useSDK();

  return useQuery({
    queryKey: [...projectsKey, "managed", organizationId],
    queryFn: async ({ signal }) =>
      unwrapSdkResult(await sdk.projects.list({ accessScope: { organizationId } }, { signal })).data,
  });
}

/** The list loads again either way, because somebody else may have changed it when a change is refused. */
export function useChangeProject<Input>(change: (sdk: SdkClient, input: Input) => Promise<unknown>) {
  const sdk = useSDK();
  const client = useQueryClient();
  // The Projects that the User can open are read outside the cache of one Organization.
  const shared = use(SharedQueryClientContext);

  return useMutation({
    mutationFn: async (input: Input) => change(sdk, input),
    onSettled: async () => Promise.all([client, shared].map(async (each) => each && refreshProjects(each))),
  });
}

export function useProjectHistory(organizationId: string, id: string, page: number) {
  const sdk = useSDK();

  return useQuery({
    queryKey: [...projectsKey, id, "history", page],
    gcTime: 0,
    queryFn: async ({ signal }) =>
      unwrapSdkResult(
        await sdk.projects.history({ id, page, pageSize: 10, accessScope: { organizationId } }, { signal }),
      ),
  });
}
