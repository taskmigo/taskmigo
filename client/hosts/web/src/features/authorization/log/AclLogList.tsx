"use client";

import { createColumnHelper } from "@tanstack/react-table";
import type { AclLogEntry } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { DataTable, type DataTableFeatures } from "@taskmigo/ui/DataTable";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useMemo } from "react";
import { expressionFilter } from "#/features/shared/list/ExpressionFilterField.tsx";
import { useColumns } from "#/features/shared/list/use-columns.ts";
import { useServerList } from "#/features/shared/list/use-server-list.ts";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";
import { aclLogPath } from "#/routes.ts";
import { DecisionBadge } from "../playground/OutcomeBadge.tsx";
import { Instant } from "#/features/account/time-zone/Instant.tsx";
import { Actor, Api } from "./AclLogParts.tsx";

const columnHelper = createColumnHelper<DataTableFeatures, AclLogEntry>();
const expression = expressionFilter("access-control.acl-logs.list", "object.allowed == false");
const methods = ["GET", "POST", "PUT", "PATCH", "DELETE"];
const optionalColumns = ["actorName", "path", "allowed", "occurredAt"] as const;

function RequestLink({ id }: { id: string }) {
  return (
    <Link
      href={aclLogPath(id)}
      className="rounded-sm font-mono text-sm break-all hover:underline focus-visible:underline"
    >
      {id}
    </Link>
  );
}

/** The requests that access rules allowed or refused, the newest first. */
export function AclLogList({ userId }: { userId: string }) {
  const t = useTranslations("aclLog");
  const decision = useTranslations("statementPlayground.decision");
  const sdk = useSDK();
  const list = useServerList(["aclLogs"], 20, (input, signal) => sdk.aclLogs.list(input, { signal }));
  const shown = useColumns("taskmigo:acl-log-columns:v1:" + userId, optionalColumns, optionalColumns);

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("id", {
          header: "Request ID",
          enableHiding: false,
          enableSorting: false,
          meta: { label: "Request ID", filter: { kind: "text" } },
          cell: ({ getValue }) => <RequestLink id={getValue()} />,
        }),
        columnHelper.accessor("actorName", {
          header: t("actor"),
          meta: { label: t("actor"), filter: { kind: "text" } },
          cell: ({ row }) => <Actor entry={row.original} />,
        }),
        columnHelper.accessor("method", {
          meta: {
            label: "Method",
            filterOnly: true,
            filter: {
              kind: "select",
              anyLabel: t("any"),
              options: methods.map((method) => ({ value: method, label: method })),
            },
          },
        }),
        columnHelper.accessor("path", {
          header: "API",
          meta: { label: "API", cellClassName: "whitespace-normal", filter: { kind: "text" } },
          cell: ({ row }) => <Api entry={row.original} />,
        }),
        columnHelper.accessor("allowed", {
          header: t("result"),
          meta: {
            label: t("result"),
            filter: {
              kind: "select",
              anyLabel: t("any"),
              options: [
                { value: "true", label: decision("allowed") },
                { value: "false", label: decision("denied") },
              ],
            },
          },
          cell: ({ getValue }) => <DecisionBadge allowed={getValue()} />,
        }),
        columnHelper.accessor("occurredAt", {
          header: t("time"),
          meta: { label: t("time") },
          cell: ({ getValue }) => <Instant at={getValue()} precise />,
        }),
      ]),
    [t, decision],
  );

  const visible = new Set<string>(shown.visible);
  const columnVisibility = Object.fromEntries(optionalColumns.map((id) => [id, visible.has(id)]));

  return (
    <section className="space-y-4">
      <ListHeading title={t("title")} description={t("subtitle")} />
      <DataTable
        {...list.table}
        columns={columns}
        subject={{ plural: t("subject") }}
        state={{ ...list.table.state, columnVisibility }}
        onColumnVisibilityChange={(updater) => {
          const next = typeof updater === "function" ? updater(columnVisibility) : updater;

          shown.update(optionalColumns.filter((id) => next[id]));
        }}
        toolbar={{
          defaultVisible: optionalColumns,
          defaultSort: { id: "occurredAt", desc: true, description: t("newestFirst") },
          expression,
        }}
        renderCard={({ original: entry }) => (
          <div className="space-y-2 px-3 py-3">
            <div className="flex items-start justify-between gap-3">
              <RequestLink id={entry.id} />
              <DecisionBadge allowed={entry.allowed} />
            </div>
            <p>
              <Api entry={entry} />
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <Actor entry={entry} />
              <Instant at={entry.occurredAt} precise />
            </div>
          </div>
        )}
        empty={<p className="rounded-lg border p-6 text-center text-muted-foreground">{t("empty")}</p>}
      />
    </section>
  );
}
