"use client";

import { useSDK } from "@taskmigo/sdk-react";
import { useQuery } from "@tanstack/react-query";
import { createColumnHelper } from "@tanstack/react-table";
import { Badge, DataTable, type DataTableFeatures } from "@taskmigo/ui";
import type { templateHistoryEnvelope } from "@taskmigo/protocol";
import type { z } from "zod";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";

type Template = z.infer<typeof templateHistoryEnvelope>["data"][number];

const columnHelper = createColumnHelper<DataTableFeatures, Template>();

const columns = columnHelper.columns([
  columnHelper.accessor("version", { header: "Version" }),
  columnHelper.accessor("status", {
    header: "Status",
    cell: ({ getValue }) => <Badge variant="secondary">{getValue()}</Badge>,
  }),
  columnHelper.accessor("activatedAt", { header: "Activated" }),
]);

/** Display the immutable Template history for the selected Ticket Type. */
export function TicketTemplateHistory({ ticketTypeId }: { ticketTypeId: string }) {
  const sdk = useSDK();

  const query = useQuery({
    queryKey: ["ticketTypes", ticketTypeId, "templates"],
    gcTime: 0,
    queryFn: async ({ signal }) =>
      unwrapSdkResult(await sdk.ticketTypes.listTemplates({ id: ticketTypeId }, { signal })),
  });

  return (
    <section className="space-y-6">
      <ListHeading headingLevel="h2" title="Templates" description="Template versions for the selected ticket type." />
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
