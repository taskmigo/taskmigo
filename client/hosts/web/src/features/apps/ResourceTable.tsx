"use client";

import { useQuery } from "@tanstack/react-query";
import { createColumnHelper, type PaginationState } from "@tanstack/react-table";
import { useSDK } from "@taskmigo/sdk-react";
import { DataTable, type DataTableFeatures } from "@taskmigo/ui/DataTable";
import { useMemo, useState } from "react";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { listOperation } from "./operations.ts";

type Row = Record<string, unknown>;

export interface ResourceTableColumn {
  field: string;
  label: string;
}

const columnHelper = createColumnHelper<DataTableFeatures, Row>();

/** Shows the rows of a list operation, page by page. */
export function ResourceTable({ operation, columns }: { operation: string; columns: readonly ResourceTableColumn[] }) {
  const tableColumns = useMemo(
    () =>
      columnHelper.columns(
        columns.map(({ field, label }) =>
          columnHelper.accessor((row) => row[field], {
            id: field,
            header: label,
            cell: ({ getValue }) => String(getValue() ?? "—"),
          }),
        ),
      ),
    [columns],
  );

  const sdk = useSDK();
  const errorText = useErrorText();
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 20 });

  const query = useQuery({
    queryKey: ["apps", operation, pagination],
    gcTime: 0,
    queryFn: async ({ signal }) =>
      listOperation(operation)(sdk, { page: pagination.pageIndex + 1, pageSize: pagination.pageSize }, signal),
  });

  return (
    <DataTable
      columns={tableColumns}
      data={query.data?.data}
      status={{ loading: query.isPending, error: errorText(query.error), retry: () => void query.refetch() }}
      state={{ pagination }}
      onPaginationChange={setPagination}
      rowCount={query.data?.meta.pagination?.offset.totalItems}
    />
  );
}
