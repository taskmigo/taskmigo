"use client";

import { createColumnHelper } from "@tanstack/react-table";
import { ChevronRight, ClipboardList } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import type { Ticket, TicketType } from "@taskmigo/protocol";
import { Badge } from "@taskmigo/ui/Badge";
import { linkButtonVariants } from "@taskmigo/ui/Button";
import type { DataTableFeatures } from "@taskmigo/ui/DataTable";
import { ticketPath } from "#/routes.ts";
import { TicketTypeBadge } from "#/features/ticketing/ticket-types/TicketTypeBadge.tsx";

const columnHelper = createColumnHelper<DataTableFeatures, Ticket>();

export const date = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });

/** Columns filter and sort on the server; the viewer's choice only hides the optional ones. */
export function useTicketColumns(types: readonly TicketType[]) {
  return useMemo(() => {
    const findType = (id: string) => types.find((type) => type.id === id);

    return columnHelper.columns([
      columnHelper.accessor("title", {
        header: "Title",
        enableHiding: false,
        enableSorting: false,
        meta: {
          label: "Title",
          filter: { kind: "text", ariaLabel: "Search by title", label: "Search by title" },
          cellClassName: "max-w-sm whitespace-normal font-medium",
        },
        cell: ({ row, getValue }) => (
          <Link className="flex items-center gap-3 hover:text-primary" href={ticketPath(row.original.id)}>
            <ClipboardList className="size-4 shrink-0 text-muted-foreground" />
            {getValue()}
          </Link>
        ),
      }),
      columnHelper.accessor("status", {
        header: "Status",
        enableSorting: false,
        meta: {
          label: "Status",
          filter: { kind: "text", placeholder: "Any status", ariaLabel: "Filter status", label: "Status" },
        },
        cell: ({ getValue }) => (
          <Badge variant="secondary" className="rounded-md">
            {getValue()}
          </Badge>
        ),
      }),
      columnHelper.accessor("ticketTypeId", {
        header: "Type",
        enableSorting: false,
        meta: {
          label: "Type",
          filter: {
            kind: "select",
            anyLabel: "All types",
            ariaLabel: "Ticket type",
            label: "Ticket type",
            options: types.map((type) => ({
              value: type.id,
              label: type.name,
              node: <TicketTypeBadge type={type} />,
              itemNode: <TicketTypeBadge type={type} surface="popover" />,
            })),
          },
        },
        cell: ({ getValue }) => <TicketTypeBadge type={findType(getValue())} />,
      }),
      columnHelper.accessor("updatedAt", {
        header: "Updated",
        enableSorting: false,
        meta: { label: "Updated", cellClassName: "text-muted-foreground" },
        cell: ({ getValue }) => date.format(new Date(getValue())),
      }),
      columnHelper.display({
        id: "open",
        header: () => <span className="sr-only">Open</span>,
        enableHiding: false,
        cell: ({ row }) => (
          <Link
            href={ticketPath(row.original.id)}
            aria-label={"Open " + row.original.title}
            className={linkButtonVariants("ghost", undefined, "md", true)}
          >
            <ChevronRight />
          </Link>
        ),
      }),
    ]);
  }, [types]);
}
