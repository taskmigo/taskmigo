"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createColumnHelper, type PaginationState } from "@tanstack/react-table";
import type { z } from "zod";
import type { statementListEnvelope } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { Badge } from "@taskmigo/ui/Badge";
import { DataTable, type DataTableFeatures } from "@taskmigo/ui/DataTable";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";

type Statement = z.infer<typeof statementListEnvelope>["data"][number];

const columnHelper = createColumnHelper<DataTableFeatures, Statement>();

const columns = columnHelper.columns([
  columnHelper.accessor("code", { header: "Rule", cell: ({ getValue }) => getValue() ?? "—" }),
  columnHelper.accessor("description", { header: "Description", cell: ({ getValue }) => getValue() ?? "—" }),
  columnHelper.accessor("effect", {
    header: "Effect",
    cell: ({ getValue }) => <Badge variant="secondary">{getValue() ?? "—"}</Badge>,
  }),
  columnHelper.accessor("scope", { header: "Scope", cell: ({ getValue }) => getValue() ?? "—" }),
]);

export function AccessRuleList() {
  const sdk = useSDK();
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 20 });

  const query = useQuery({
    queryKey: ["statements", pagination],
    gcTime: 0,
    queryFn: async ({ signal }) =>
      unwrapSdkResult(
        await sdk.statements.list({ page: pagination.pageIndex + 1, pageSize: pagination.pageSize }, { signal }),
      ),
  });

  const rowCount = query.data?.meta.pagination?.offset?.totalItems;

  return (
    <section className="space-y-6">
      <ListHeading title="Access rules" description="Authorization statements defined for this workspace." />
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
