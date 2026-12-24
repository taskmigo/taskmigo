import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { PaginationState } from "@tanstack/react-table";
import type { ResourceEnvelope } from "@taskmigo/protocol";
import { useState } from "react";
import { unwrapSdkResult, type SdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { emptySearch, listInput, type ListSearch } from "./list-search.ts";

/**
 * A list that the server filters, sorts and pages, as properties of a `DataTable`.
 *
 * @param queryKey names the list; the page and the search are added to it
 */
export function useServerList<T>(
  queryKey: readonly unknown[],
  pageSize: number,
  load: (input: ReturnType<typeof listInput>, signal: AbortSignal) => Promise<SdkResult<ResourceEnvelope<T[]>>>,
) {
  const client = useQueryClient();
  const errorText = useErrorText();
  const [applied, setApplied] = useState<ListSearch>(emptySearch);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize });

  const options = (search: ListSearch, page: number) => {
    const input = listInput(search, page, pagination.pageSize);

    return {
      queryKey: [...queryKey, input],
      queryFn: async ({ signal }: { signal: AbortSignal }) => unwrapSdkResult(await load(input, signal)),
    };
  };

  const query = useQuery({ ...options(applied, pagination.pageIndex + 1), gcTime: 0 });

  return {
    query,
    table: {
      data: query.data?.data,
      status: { loading: query.isPending, error: errorText(query.error), retry: () => void query.refetch() },
      state: {
        pagination,
        sorting: applied.sorting,
        columnFilters: applied.columnFilters,
        globalFilter: applied.globalFilter,
      },
      rowCount: query.data?.meta.pagination?.offset.totalItems,
      onPaginationChange: setPagination,
      /** The server confirms a new search before it replaces the applied one. */
      onSearchChange: async (patch: Partial<ListSearch>) => {
        const next = { ...applied, ...patch };

        await client.query({ ...options(next, 1), gcTime: 1000, staleTime: 0, retry: false });

        setApplied(next);
      },
    },
  };
}
