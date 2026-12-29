"use client";

import { useQuery } from "@tanstack/react-query";
import type { ColumnFiltersState, PaginationState, SortingState } from "@tanstack/react-table";
import { createColumnHelper } from "@tanstack/react-table";
import { useSDK } from "@taskmigo/sdk-react";
import { Card, CardContent, CardHeader, CardTitle } from "@taskmigo/ui/Card";
import { DataTable, type DataTableFeatures } from "@taskmigo/ui/DataTable";
import { ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { SdkRequestError, unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { defineUIResource } from "#/internal/shared/ui-access/define.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { visibleStatements, type Statement } from "./effective-statements-view.ts";

const columnHelper = createColumnHelper<DataTableFeatures, Statement>();

const pageSize = 10;
const contentId = "person-statements-content";

export const effectiveStatementsResource = defineUIResource({
  id: "people.detail.effective-statements",
  label: "Effective Statements of a person",
  context: "instance",
});

/**
 * The effective Statements of one person, as a collapsed card that reads them only when opened.
 *
 * Only System Operators may read them. The server answers everyone else with a refusal, and then the card
 * disappears, so the data is never requested, cached or shown for anyone else.
 */
export function EffectiveStatements({ id }: { id: string }) {
  const t = useTranslations("people.statements");
  const sdk = useSDK();
  const errorText = useErrorText();
  const [open, setOpen] = useState(false);
  const [filters, setFilters] = useState<ColumnFiltersState>([]);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize });

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.accessor("code", {
          header: t("code"),
          meta: { label: t("code"), filter: { kind: "text" } },
          cell: ({ getValue }) => <span className="font-mono text-sm break-all">{getValue()}</span>,
        }),
        columnHelper.accessor("description", {
          header: t("description"),
          meta: { label: t("description"), filter: { kind: "text" } },
          cell: ({ getValue }) => getValue() ?? "—",
        }),
      ]),
    [t],
  );

  // Read again on every visit and never share the result between people.
  const resource = useQuery({
    queryKey: ["users", id, "effective-statements"],
    enabled: open,
    gcTime: 0,
    retry: false,
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.users.effectiveStatements({ id }, { signal })),
  });

  if (resource.isError && resource.error instanceof SdkRequestError && resource.error.status === 403) {
    return;
  }

  const statements = resource.data?.data.statements;
  const view = visibleStatements(statements ?? [], filters, sorting, pagination);

  return (
    <Card size="sm" role="region" aria-labelledby="person-statements">
      <CardHeader className={open ? "border-b" : undefined}>
        <CardTitle>
          <h2 id="person-statements" className="text-base font-semibold">
            <button
              type="button"
              aria-expanded={open}
              aria-controls={contentId}
              className="flex w-full items-center gap-2 rounded-sm text-left"
              onClick={() => setOpen((current) => !current)}
            >
              <ChevronRight aria-hidden="true" className={`size-4 transition-transform ${open ? "rotate-90" : ""}`} />
              {t("title")}
            </button>
          </h2>
        </CardTitle>
      </CardHeader>
      {open && (
        <CardContent id={contentId} className="space-y-3">
          <p className="text-sm text-muted-foreground">{t("note")}</p>
          <DataTable
            columns={columns}
            data={view.page}
            subject={{ plural: t("subject") }}
            status={{
              loading: resource.isPending,
              error: errorText(resource.error),
              retry: () => void resource.refetch(),
            }}
            state={{ pagination, sorting, columnFilters: filters }}
            rowCount={view.total}
            onPaginationChange={setPagination}
            onSearchChange={(search) => {
              setSorting(search.sorting ?? sorting);
              setFilters(search.columnFilters ?? filters);
            }}
            toolbar={{ defaultSort: { id: "code", desc: false, description: t("defaultSort") } }}
            renderCard={({ original: statement }) => (
              <div className="space-y-1 px-2 py-2">
                <p className="font-mono text-sm break-all">{statement.code}</p>
                {statement.description && (
                  <p className="text-sm break-words text-muted-foreground">{statement.description}</p>
                )}
              </div>
            )}
            empty={<p className="rounded-lg border p-6 text-center text-muted-foreground">{t("empty")}</p>}
          />
        </CardContent>
      )}
    </Card>
  );
}
