"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createColumnHelper, type PaginationState } from "@tanstack/react-table";
import type { z } from "zod";
import type { userAuditLogListEnvelope } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { DataTable, type DataTableFeatures } from "@taskmigo/ui/DataTable";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";

type AuditLog = z.infer<typeof userAuditLogListEnvelope>["data"][number];

const columnHelper = createColumnHelper<DataTableFeatures, AuditLog>();

const columns = columnHelper.columns([
  columnHelper.accessor("occurredAt", { header: "When", cell: ({ getValue }) => getValue() ?? "—" }),
  columnHelper.accessor("entityId", { header: "User", cell: ({ getValue }) => getValue() ?? "—" }),
  columnHelper.accessor("operation", { header: "Action", cell: ({ getValue }) => getValue() ?? "—" }),
]);

export function UserAuditLog() {
  const sdk = useSDK();
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 20 });

  const query = useQuery({
    queryKey: ["audit", pagination],
    gcTime: 0,
    queryFn: async ({ signal }) =>
      unwrapSdkResult(
        await sdk.audit.listUserLogs({ page: pagination.pageIndex + 1, pageSize: pagination.pageSize }, { signal }),
      ),
  });

  const rowCount = query.data?.meta.pagination?.offset?.totalItems;

  return (
    <section className="space-y-6">
      <ListHeading title="Audit history" description="Review changes to user identities." />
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
