"use client";

import { createColumnHelper } from "@tanstack/react-table";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";
import { Badge } from "@taskmigo/ui/Badge";
import { Button } from "@taskmigo/ui/Button";
import { DataTable, type DataTableFeatures } from "@taskmigo/ui/DataTable";
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import Link from "next/link";
import { ticketFieldPath } from "#/routes.ts";
import { knownMessage } from "#/internal/shared/known-message.ts";
import type { RegisteredField } from "./ticket-field-management-model";
import { useTicketFields } from "./ticket-field-queries";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";

const columnHelper = createColumnHelper<DataTableFeatures, RegisteredField>();

export function TicketFieldsList({ onCreate }: { onCreate: () => void }) {
  const t = useTranslations("ticketFields.list");
  const types = useTranslations("ticketFields.dataTypes");
  const statusLabels = useTranslations("ticketFields.status");

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("label", {
          header: t("name"),
          cell: ({ row }) => (
            <Link className="text-primary hover:underline" href={ticketFieldPath(row.original.id)}>
              {row.original.label}
            </Link>
          ),
        }),
        columnHelper.accessor("key", { header: t("key") }),
        columnHelper.accessor("dataType", {
          header: t("dataType"),
          cell: ({ getValue }) => knownMessage(types, getValue()),
        }),
        columnHelper.accessor("status", {
          header: t("status"),
          cell: ({ getValue }) => <Badge variant="secondary">{knownMessage(statusLabels, getValue())}</Badge>,
        }),
      ]),
    [t, types, statusLabels],
  );

  const query = useTicketFields();
  const errorText = useErrorText();

  return (
    <section className="space-y-6">
      <ListHeading
        title={t("title")}
        description={t("description")}
        action={
          <Button onClick={onCreate}>
            <Plus />
            {t("create")}
          </Button>
        }
      />
      <DataTable
        columns={columns}
        data={query.data?.data}
        status={{ loading: query.isPending, error: errorText(query.error), retry: () => void query.refetch() }}
      />
    </section>
  );
}
