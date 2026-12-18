"use client";

import { createColumnHelper } from "@tanstack/react-table";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";
import { Badge } from "@taskmigo/ui/Badge";
import { Button } from "@taskmigo/ui/Button";
import { DataTable, type DataTableFeatures } from "@taskmigo/ui/DataTable";
import { Plus } from "lucide-react";
import Link from "next/link";
import { ticketFieldPath } from "#/routes.ts";
import type { RegisteredField } from "./ticket-field-management-model";
import { useTicketFields } from "./ticket-field-queries";

const columnHelper = createColumnHelper<DataTableFeatures, RegisteredField>();

const columns = columnHelper.columns([
  columnHelper.accessor("label", {
    header: "Name",
    cell: ({ row }) => (
      <Link className="text-primary hover:underline" href={ticketFieldPath(row.original.id)}>
        {row.original.label}
      </Link>
    ),
  }),
  columnHelper.accessor("key", { header: "Key" }),
  columnHelper.accessor("dataType", { header: "Data type" }),
  columnHelper.accessor("status", {
    header: "Status",
    cell: ({ getValue }) => <Badge variant="secondary">{getValue()}</Badge>,
  }),
]);

export function TicketFieldsList({ onCreate }: { onCreate: () => void }) {
  const query = useTicketFields();

  return (
    <section className="space-y-6">
      <ListHeading
        title="Ticket fields"
        description="Shared field definitions available to templates."
        action={
          <Button onClick={onCreate}>
            <Plus />
            Create ticket field
          </Button>
        }
      />
      <DataTable
        columns={columns}
        data={query.data?.data}
        loading={query.isPending}
        error={query.error?.message}
        onRetry={() => void query.refetch()}
      />
    </section>
  );
}
