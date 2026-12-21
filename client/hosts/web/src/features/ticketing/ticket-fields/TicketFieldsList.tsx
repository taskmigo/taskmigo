"use client";

import { createColumnHelper } from "@tanstack/react-table";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";

import { Button } from "@taskmigo/ui/Button";
import { AdministrationTable, LifecycleBadge } from "../AdministrationTable";
import type { DataTableFeatures } from "@taskmigo/ui/DataTable";
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import Link from "next/link";
import { ticketFieldPath } from "#/routes.ts";
import { knownMessage } from "#/internal/shared/known-message.ts";
import { fieldDataType, type RegisteredField } from "./ticket-field-management-model";
import { useTicketFields } from "./ticket-field-queries";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";

const columnHelper = createColumnHelper<DataTableFeatures, RegisteredField>();

export function TicketFieldsList({ onCreate }: { onCreate: () => void }) {
  const t = useTranslations("ticketFields.list");
  const types = useTranslations("ticketFields.dataTypes");
  const statusLabels = useTranslations("ticketAdministration");

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("label", {
          id: "name",
          header: t("name"),
          enableHiding: false,
          meta: {
            label: t("name"),
            filter: { kind: "text" },
            cellClassName: "max-w-0 w-full whitespace-normal wrap-anywhere md:w-2/5",
          },
          cell: ({ row }) => (
            <Link
              className="inline-flex min-h-11 max-w-full items-center text-primary hover:underline"
              href={ticketFieldPath(row.original.id)}
            >
              {row.original.label}
            </Link>
          ),
        }),
        columnHelper.accessor("key", { header: t("key"), meta: { label: t("key"), filter: { kind: "text" } } }),
        columnHelper.accessor("dataType", {
          header: t("dataType"),
          meta: {
            label: t("dataType"),
            filter: {
              kind: "select",
              anyLabel: statusLabels("anyType"),
              options: fieldDataType.options.map((value) => ({ value, label: types(value) })),
            },
          },
          cell: ({ getValue }) => knownMessage(types, getValue()),
        }),
        columnHelper.accessor("status", {
          header: t("status"),
          meta: {
            label: t("status"),
            filter: {
              kind: "select",
              anyLabel: statusLabels("anyStatus"),
              options: ["ACTIVE", "ARCHIVED"].map((value) => ({ value, label: knownMessage(statusLabels, value) })),
            },
          },
          cell: ({ getValue }) => <LifecycleBadge status={getValue()} label={knownMessage(statusLabels, getValue())} />,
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
      <AdministrationTable
        resource="ticketFields"
        columns={columns}
        data={query.data?.data}
        status={{
          skeleton: true,
          loading: query.isPending,
          error: errorText(query.error),
          retry: () => void query.refetch(),
        }}
      />
    </section>
  );
}
