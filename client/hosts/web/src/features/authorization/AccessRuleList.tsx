"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { createColumnHelper, type PaginationState } from "@tanstack/react-table";
import type { z } from "zod";
import type { statementListEnvelope } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { Badge } from "@taskmigo/ui/Badge";
import { DataTable, type DataTableFeatures } from "@taskmigo/ui/DataTable";
import { formLinkVariants } from "@taskmigo/ui/Form";
import { FlaskConical } from "lucide-react";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { routes } from "#/routes.ts";
import { usePlaygroundOperations } from "./playground/playground-queries.ts";

type Statement = z.infer<typeof statementListEnvelope>["data"][number];

const columnHelper = createColumnHelper<DataTableFeatures, Statement>();

export function AccessRuleList() {
  const t = useTranslations("accessRules");

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("code", { header: t("rule"), cell: ({ getValue }) => getValue() ?? "—" }),
        columnHelper.accessor("description", { header: t("description"), cell: ({ getValue }) => getValue() ?? "—" }),
        columnHelper.accessor("effect", {
          header: t("effect"),
          cell: ({ getValue }) => <Badge variant="secondary">{getValue() ?? "—"}</Badge>,
        }),
        columnHelper.accessor("scope", { header: t("scope"), cell: ({ getValue }) => getValue() ?? "—" }),
        columnHelper.accessor((rule) => rule.appliesTo?.kind, {
          id: "appliesTo",
          header: t("appliesTo.label"),
          cell: ({ getValue }) => {
            const kind = getValue();

            return kind ? t(`appliesTo.${kind}`) : "—";
          },
        }),
      ]),
    [t],
  );

  const sdk = useSDK();
  const errorText = useErrorText();
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 20 });

  const query = useQuery({
    queryKey: ["statements", pagination],
    gcTime: 0,
    queryFn: async ({ signal }) =>
      unwrapSdkResult(
        await sdk.statements.list({ page: pagination.pageIndex + 1, pageSize: pagination.pageSize }, { signal }),
      ),
  });

  const { query: playground } = usePlaygroundOperations();
  const rowCount = query.data?.meta.pagination?.offset?.totalItems;

  return (
    <section className="space-y-6">
      <ListHeading
        title={t("title")}
        description={t("subtitle")}
        action={
          playground.isSuccess && (
            <Link href={routes.statementPlayground} className={formLinkVariants("outline")}>
              <FlaskConical /> {t("playground")}
            </Link>
          )
        }
      />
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
