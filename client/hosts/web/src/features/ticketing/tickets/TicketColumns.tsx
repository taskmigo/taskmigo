"use client";

import { createColumnHelper } from "@tanstack/react-table";
import { ChevronRight, ClipboardList } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { useMemo } from "react";
import type { Ticket, TicketType } from "@taskmigo/protocol";
import { Badge } from "@taskmigo/ui/Badge";
import { linkButtonVariants } from "@taskmigo/ui/Button";
import type { DataTableFeatures } from "@taskmigo/ui/DataTable";
import { ticketPath } from "#/routes.ts";
import { TicketTypeBadge } from "#/features/ticketing/ticket-types/TicketTypeBadge.tsx";

const columnHelper = createColumnHelper<DataTableFeatures, Ticket>();

/** Columns filter and sort on the server; the viewer's choice only hides the optional ones. */
export function useTicketColumns(types: readonly TicketType[]) {
  const t = useTranslations("tickets.columns");
  const format = useFormatter();

  return useMemo(() => {
    const date = { format: (value: Date) => format.dateTime(value, { dateStyle: "medium", timeZone: "UTC" }) };
    const findType = (id: string) => types.find((type) => type.id === id);

    return columnHelper.columns([
      columnHelper.accessor("title", {
        header: t("title"),
        enableHiding: false,
        enableSorting: false,
        meta: {
          label: t("title"),
          filter: { kind: "text", ariaLabel: t("searchByTitle"), label: t("searchByTitle") },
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
        header: t("status"),
        enableSorting: false,
        meta: {
          label: t("status"),
          filter: { kind: "text", placeholder: t("anyStatus"), ariaLabel: t("filterStatus"), label: t("status") },
        },
        cell: ({ getValue }) => (
          <Badge variant="secondary" className="rounded-md">
            {getValue()}
          </Badge>
        ),
      }),
      columnHelper.accessor("ticketTypeId", {
        header: t("type"),
        enableSorting: false,
        meta: {
          label: t("type"),
          filter: {
            kind: "select",
            anyLabel: t("allTypes"),
            ariaLabel: t("ticketType"),
            label: t("ticketType"),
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
        header: t("updated"),
        enableSorting: false,
        meta: { label: t("updated"), cellClassName: "text-muted-foreground" },
        cell: ({ getValue }) => date.format(new Date(getValue())),
      }),
      columnHelper.display({
        id: "open",
        header: () => <span className="sr-only">{t("open")}</span>,
        enableHiding: false,
        cell: ({ row }) => (
          <Link
            href={ticketPath(row.original.id)}
            aria-label={t("openTicket", { title: row.original.title })}
            className={linkButtonVariants("ghost", undefined, "md", true)}
          >
            <ChevronRight />
          </Link>
        ),
      }),
    ]);
  }, [types, t, format]);
}
