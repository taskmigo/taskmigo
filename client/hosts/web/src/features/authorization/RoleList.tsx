"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createColumnHelper, type PaginationState } from "@tanstack/react-table";
import type { z } from "zod";
import type { roleListEnvelope } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { DataTable, type DataTableFeatures } from "@taskmigo/ui/DataTable";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";

type Role = z.infer<typeof roleListEnvelope>["data"][number];

const columnHelper = createColumnHelper<DataTableFeatures, Role>();

const columns = columnHelper.columns([
  columnHelper.accessor("displayName", { header: "Name", cell: ({ getValue }) => getValue() ?? "—" }),
  columnHelper.accessor("code", { header: "Code", cell: ({ getValue }) => getValue() ?? "—" }),
  columnHelper.accessor("description", { header: "Description", cell: ({ getValue }) => getValue() ?? "—" }),
]);

export function RoleList() {
  const sdk = useSDK();
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 20 });

  const query = useQuery({
    queryKey: ["roles", pagination],
    gcTime: 0,
    queryFn: async ({ signal }) =>
      unwrapSdkResult(
        await sdk.roles.list({ page: pagination.pageIndex + 1, pageSize: pagination.pageSize }, { signal }),
      ),
  });

  const rowCount = query.data?.meta.pagination?.offset?.totalItems;

  return (
    <section className="space-y-6">
      <ListHeading title="Roles" description="Access roles in this workspace." />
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
