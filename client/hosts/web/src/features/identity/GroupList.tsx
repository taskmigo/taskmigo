"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createColumnHelper, type PaginationState } from "@tanstack/react-table";
import type { z } from "zod";
import type { groupListEnvelope } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { DataTable, type DataTableFeatures } from "@taskmigo/ui/DataTable";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";

type Group = z.infer<typeof groupListEnvelope>["data"][number];

const columnHelper = createColumnHelper<DataTableFeatures, Group>();

const columns = columnHelper.columns([
  columnHelper.accessor("displayName", { header: "Name", cell: ({ getValue }) => getValue() ?? "—" }),
  columnHelper.accessor("code", { header: "Code", cell: ({ getValue }) => getValue() ?? "—" }),
  columnHelper.accessor("description", { header: "Description", cell: ({ getValue }) => getValue() ?? "—" }),
]);

export function GroupList() {
  const sdk = useSDK();
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 20 });

  const query = useQuery({
    queryKey: ["groups", pagination],
    gcTime: 0,
    queryFn: async ({ signal }) =>
      unwrapSdkResult(
        await sdk.groups.list({ page: pagination.pageIndex + 1, pageSize: pagination.pageSize }, { signal }),
      ),
  });

  const rowCount = query.data?.meta.pagination?.offset?.totalItems;

  return (
    <section className="space-y-6">
      <ListHeading title="Groups" description="How people are organized." />
      <DataTable
        columns={columns}
        data={query.data?.data}
        loading={query.isPending}
        error={query.error?.message}
        onRetry={() => void query.refetch()}
        state={{ pagination }}
        onPaginationChange={setPagination}
        rowCount={rowCount}
      />
    </section>
  );
}
