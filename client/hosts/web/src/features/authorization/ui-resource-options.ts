"use client";

import { useQueries, type UseQueryResult } from "@tanstack/react-query";
import type { UIResourceItem } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";

interface Catalog {
  resources: UIResourceItem[];
  families: UIResourceItem[];
}

/** Every part and family once. A family is offered as the pattern of all its members, such as the custom Fields. */
function combine(results: UseQueryResult<Catalog>[]) {
  const parts = results.flatMap(({ data }) => [
    ...(data?.resources ?? []),
    ...(data?.families ?? []).map((family) => ({ ...family, id: family.id + ".*" })),
  ]);

  return [...new Map(parts.map((part) => [part.id, part])).values()];
}

/**
 * The parts of the user interface that a UI Statement can target, in the given access scopes; an Organization of
 * `undefined` is the Instance. Whoever may not read them can still write a target.
 */
export function useUIResourceOptions(organizationIds: readonly (string | undefined)[], enabled = true) {
  const sdk = useSDK();

  return useQueries({
    queries: organizationIds.map((organizationId) => ({
      queryKey: ["uiResources", organizationId ?? "instance"],
      enabled,
      gcTime: 0,
      staleTime: Number.POSITIVE_INFINITY,
      retry: false,
      queryFn: async ({ signal }: { signal: AbortSignal }): Promise<Catalog> =>
        unwrapSdkResult(await sdk.uiAccess.resources(organizationId ? { organizationId } : {}, { signal })).data,
    })),
    combine,
  });
}
