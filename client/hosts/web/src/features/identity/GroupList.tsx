"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createColumnHelper, type PaginationState } from "@tanstack/react-table";
import type { z } from "zod";
import type { groupListEnvelope } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { DataTable, type DataTableFeatures } from "@taskmigo/ui/DataTable";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";

type Group = z.infer<typeof groupListEnvelope>["data"][number];

const columnHelper = createColumnHelper<DataTableFeatures, Group>();

export function GroupList() {
  const t = useTranslations("groups");

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("displayName", { header: t("name"), cell: ({ getValue }) => getValue() ?? "—" }),
        columnHelper.accessor("code", { header: t("code"), cell: ({ getValue }) => getValue() ?? "—" }),
        columnHelper.accessor("description", { header: t("description"), cell: ({ getValue }) => getValue() ?? "—" }),
      ]),
    [t],
  );

  const sdk = useSDK();
  const errorText = useErrorText();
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
      <ListHeading title={t("title")} description={t("subtitle")} />
      <DataTable
        columns={columns}
        data={query.data?.data}
        status={{ loading: query.isPending, error: errorText(query.error), retry: () => void query.refetch() }}
        state={{ pagination }}
        onPaginationChange={setPagination}
        rowCount={rowCount}
      />
    </section>
  );
}
