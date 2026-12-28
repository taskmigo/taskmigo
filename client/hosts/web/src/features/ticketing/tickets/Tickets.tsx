"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { PaginationState } from "@tanstack/react-table";
import { ChevronRight, ClipboardList, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { useSDK } from "@taskmigo/sdk-react";
import { Badge } from "@taskmigo/ui/Badge";
import { DataTable } from "@taskmigo/ui/DataTable";
import { formLinkVariants } from "@taskmigo/ui/Form";
import { WorkLink } from "#/internal/runtime/organization/WorkLink.tsx";
import { routes, ticketPath } from "#/routes.ts";
import { InstantDate } from "#/features/account/time-zone/Instant.tsx";
import { TicketTypeBadge } from "#/features/ticketing/ticket-types/TicketTypeBadge.tsx";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { expressionFilter } from "#/features/shared/list/ExpressionFilterField.tsx";
import { useColumns } from "#/features/shared/list/use-columns.ts";
import { useSchemaSortFields } from "#/features/shared/list/use-sort-fields.ts";
import { useTicketColumns } from "./TicketColumns";
import { EmptyPage, NoTickets } from "./TicketsEmpty";
import {
  columnIds,
  defaultSort,
  emptySearch,
  filterInput,
  namesOf,
  optionalColumns,
  sortRules,
  visibilityOf,
  type TicketColumn,
  type TicketSearch,
} from "./ticket-search-model";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { useReadOnlyWork } from "#/internal/runtime/organization/work-organization.ts";

const defaultPageSize = 20;
const ticketExpression = expressionFilter("tickets.list", 'object.status == "Open"');

function listInput(query: TicketSearch, currentPage: number, pageSize: number) {
  return {
    page: currentPage,
    pageSize,
    ...(query.sorting.length > 0 ? { sorts: sortRules(query.sorting) } : { sortBy: "-updatedAt" as const }),
    ...filterInput(query),
  };
}

export function Tickets({ userId }: { userId: string }) {
  const t = useTranslations("tickets.list");
  const sdk = useSDK();
  const readOnly = useReadOnlyWork();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const [applied, setApplied] = useState<TicketSearch>(emptySearch);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: defaultPageSize });
  const [clearFailure, setClearFailure] = useState<Error>();
  const [clearing, setClearing] = useState(false);

  const sortFields = useSchemaSortFields("tickets.list");

  const columnModel = useColumns<TicketColumn>(
    "taskmigo:ticket-columns:v1:" + userId,
    optionalColumns,
    optionalColumns,
  );

  const shown = new Set<string>(columnModel.visible);
  const columnVisibility = visibilityOf(columnModel.visible);

  const typesResource = useQuery({
    queryKey: ["ticketTypes"],
    gcTime: 0,
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.ticketTypes.list({}, { signal })),
  });

  const types = typesResource.isSuccess ? typesResource.data.data : [];
  const columns = useTicketColumns(types);

  const input = listInput(applied, pagination.pageIndex + 1, pagination.pageSize);

  const resource = useQuery({
    queryKey: ["tickets", input],
    gcTime: 0,
    staleTime: 1000,
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.tickets.list(input, { signal })),
  });

  /** The new search is confirmed by the server before it replaces the applied one. */
  async function applySearch(patch: Partial<TicketSearch>) {
    setClearFailure(undefined);
    const nextInput = listInput({ ...applied, ...patch }, 1, pagination.pageSize);

    await queryClient.query({
      queryKey: ["tickets", nextInput],
      gcTime: 1000,
      staleTime: 0,
      retry: false,
      queryFn: async ({ signal }) => unwrapSdkResult(await sdk.tickets.list(nextInput, { signal })),
    });

    setApplied((previous) => ({ ...previous, ...patch }));
  }

  async function clearFilters() {
    setClearing(true);
    try {
      await applySearch({ columnFilters: [], globalFilter: "" });
      setPagination((previous) => ({ ...previous, pageIndex: 0 }));
    } catch (error) {
      setClearFailure(error as Error);
    } finally {
      setClearing(false);
    }
  }

  const rows = resource.data?.data;
  const rowCount = resource.data?.meta.pagination?.offset?.totalItems;
  const emptyLater = resource.isSuccess && rows?.length === 0 && pagination.pageIndex > 0;
  const emptyFirst = resource.isSuccess && rows?.length === 0 && !emptyLater;
  const findType = (id: string) => types.find((type) => type.id === id);

  let emptyState: ReactNode;
  if (emptyLater) {
    emptyState = (
      <EmptyPage
        onPrevious={() => setPagination((previous) => ({ ...previous, pageIndex: previous.pageIndex - 1 }))}
        onFirst={() => setPagination((previous) => ({ ...previous, pageIndex: 0 }))}
      />
    );
  } else if (emptyFirst) {
    emptyState = <NoTickets failure={clearFailure} disabled={clearing} onClear={() => void clearFilters()} />;
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        {!readOnly && types.some((type) => type.status === "ACTIVE" && type.currentTemplate) && (
          <WorkLink href={routes.newTicket} className={formLinkVariants()}>
            <Plus />
            {t("create")}
          </WorkLink>
        )}
      </div>
      <DataTable
        columns={columns}
        data={rows}
        subject={{ plural: t("subjectPlural") }}
        status={{ loading: resource.isPending, error: errorText(resource.error), retry: () => void resource.refetch() }}
        state={{
          pagination,
          sorting: applied.sorting,
          columnFilters: applied.columnFilters,
          globalFilter: applied.globalFilter,
          columnVisibility,
        }}
        rowCount={rowCount}
        onPaginationChange={setPagination}
        onSearchChange={applySearch}
        onColumnVisibilityChange={(updater) => {
          const next = typeof updater === "function" ? updater(columnVisibility) : updater;

          columnModel.update(namesOf(Object.keys(next).filter((id) => next[id])));
        }}
        toolbar={{
          defaultVisible: optionalColumns.map((name) => columnIds[name]),
          defaultSort: { ...defaultSort, description: t("defaultSort") },
          sortFields,
          expression: ticketExpression,
        }}
        empty={emptyState}
        renderCard={({ original: item }) => (
          <WorkLink href={ticketPath(item.id)} className="flex min-h-14 items-center gap-3 px-4 py-2">
            <ClipboardList className="size-5 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1 space-y-2">
              <p className="font-medium">{item.title}</p>
              {shown.size > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  {shown.has("Status") && (
                    <Badge variant="secondary" className="rounded-md">
                      {item.status}
                    </Badge>
                  )}
                  {shown.has("Type") && <TicketTypeBadge type={findType(item.ticketTypeId)} />}
                  {shown.has("Updated") && <InstantDate at={item.updatedAt} />}
                </div>
              )}
            </div>
            <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
          </WorkLink>
        )}
      />
    </section>
  );
}
