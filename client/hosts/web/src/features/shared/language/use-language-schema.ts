import { type QueryClient, useQuery } from "@tanstack/react-query";
import type { LanguageContext } from "@taskmigo/protocol";
import type { SdkClient } from "@taskmigo/sdk";
import { useSDK } from "@taskmigo/sdk-react";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";

const connectionIds = new WeakMap<SdkClient["language"], number>();
let connectionSequence = 0;

export function languageSchemaKey(context: LanguageContext, language: SdkClient["language"]) {
  let connection = connectionIds.get(language);
  if (connection === undefined) {
    connection = ++connectionSequence;
    connectionIds.set(language, connection);
  }

  return ["languageSchema", connection, context] as const;
}

type LanguageSchemaKey = ReturnType<typeof languageSchemaKey>;

async function fetchLanguageSchema(language: SdkClient["language"], context: LanguageContext, signal: AbortSignal) {
  return unwrapSdkResult(await language.schema({ context }, { signal })).data;
}

type LanguageSchema = Awaited<ReturnType<typeof fetchLanguageSchema>>;

/** A null entry records a denied schema until a new authorized request succeeds. */
export async function denyLanguageSchema(queryClient: QueryClient, queryKey: LanguageSchemaKey) {
  const filters = { queryKey, exact: true };

  await queryClient.cancelQueries(filters);
  // eslint-disable-next-line unicorn/no-null -- Undefined is a no-op in TanStack Query; null records denial.
  queryClient.setQueryData<LanguageSchema | null>(queryKey, null);
  await queryClient.invalidateQueries({ ...filters, refetchType: "none" });
}

/** Check the live cache after asynchronous local completion rather than trusting a render snapshot. */
export function cachedLanguageSchema(queryClient: QueryClient, queryKey: LanguageSchemaKey) {
  const state = queryClient.getQueryState<LanguageSchema | null>(queryKey);

  return state?.status === "success" ? (state.data ?? undefined) : undefined;
}

/** Shares a schema only inside the authenticated workspace's QueryClient. */
export function useLanguageSchema(context: LanguageContext, enabled = true) {
  const sdk = useSDK();

  return useQuery<LanguageSchema | null>({
    queryKey: languageSchemaKey(context, sdk.language),
    queryFn: ({ signal }) => fetchLanguageSchema(sdk.language, context, signal),
    enabled,
    gcTime: 0,
    staleTime: 30_000,
    refetchOnWindowFocus: "always",
    refetchOnReconnect: "always",
  });
}
