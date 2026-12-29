"use client";

import { pageActions } from "#/features/shared/ui-access/actions.ts";
import { useShown, useUIAccess } from "#/internal/shared/ui-access/ui-access-context.ts";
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
import { FlaskConical, Plus } from "lucide-react";
import { useAccessPlace } from "#/features/identity/access-resource/access-place.ts";
import { useWorkPath } from "#/internal/runtime/organization/work-organization.ts";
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
        columnHelper.accessor("target", {
          header: t("target"),
          cell: ({ getValue }) => {
            const { api, ui } = getValue() ?? {};

            return ui ? (
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm break-all">{ui.resource}</span>
                {!ui.matches && <Badge variant="outline">{t("matchesNothing")}</Badge>}
              </span>
            ) : (
              <span className="font-mono text-sm break-all">{api ? `${api.method} ${api.path}` : "—"}</span>
            );
          },
        }),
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
  const { organizationId, readOnly } = useAccessPlace();
  const workPath = useWorkPath();
  const rowCount = query.data?.meta.pagination?.offset?.totalItems;
  const showPlayground = useUIAccess("statement-playground.page") === "allowed";
  const canAdd = useShown(pageActions.addOrganizationRule);

  return (
    <section className="space-y-6">
      <ListHeading
        title={t(organizationId ? "organizationTitle" : "title")}
        description={t(organizationId ? "organizationSubtitle" : "subtitle")}
        action={
          <div className="flex flex-wrap gap-2 empty:hidden">
            {showPlayground && playground.isSuccess && (
              <Link href={routes.statementPlayground} className={formLinkVariants("outline")}>
                <FlaskConical /> {t("playground")}
              </Link>
            )}
            {organizationId && canAdd && !readOnly && (
              <Link href={workPath(routes.newOrganizationRule)} className={formLinkVariants()}>
                <Plus /> {t("add")}
              </Link>
            )}
          </div>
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
