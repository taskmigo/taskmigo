"use client";

import { Alert, AlertDescription, AlertTitle } from "@taskmigo/ui/Alert";
import { Badge } from "@taskmigo/ui/Badge";
import { Button, linkButtonVariants } from "@taskmigo/ui/Button";
import { formLinkVariants } from "@taskmigo/ui/Form";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@taskmigo/ui/Table";
import { ChevronLeft, ChevronRight, ClipboardList, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useSDK } from "@taskmigo/sdk-react";
import type { TicketSortRule } from "@taskmigo/protocol";
import { routes, ticketPath } from "#/routes.ts";
import { TicketTypeBadge } from "#/features/ticketing/ticket-types/TicketTypeBadge.tsx";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { TicketFilterPopover, TicketSortPopover } from "./TicketSearchControls";
import { TicketColumns, useTicketColumns } from "./TicketColumns";
import { emptyFilter, filterInput, type TicketFilter, type TicketSearch } from "./ticket-search-model";

const pageSize = 20;

const date = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });

function listInput(query: TicketSearch, currentPage: number) {
  return {
    page: currentPage,
    pageSize,
    ...(query.sorts.length > 0 ? { sorts: query.sorts } : { sortBy: "-updatedAt" as const }),
    ...filterInput(query.filter),
  };
}

export function Tickets({ userId }: { userId: string }) {
  const sdk = useSDK();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [applied, setApplied] = useState<TicketSearch>({ filter: emptyFilter, sorts: [] });
  const [panel, setPanel] = useState<"filter" | "sort" | "columns">();
  const [applying, setApplying] = useState(false);
  const [clearFailed, setClearFailed] = useState(false);
  const columns = useTicketColumns(userId);
  const visibleColumns = new Set(columns.visible);

  function changePanel(name: "filter" | "sort" | "columns", open: boolean) {
    if (!applying) {
      setPanel((previous) => {
        if (open) {
          return name;
        }

        return previous === name ? undefined : previous;
      });
    }
  }

  const typesResource = useQuery({
    queryKey: ["ticketTypes"],
    gcTime: 0,
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.ticketTypes.list({ signal })),
  });

  const input = listInput(applied, page);

  const resource = useQuery({
    queryKey: ["tickets", input],
    gcTime: 0,
    staleTime: 1000,
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.tickets.list(input, { signal })),
  });

  async function applySearch(next: TicketSearch) {
    setClearFailed(false);
    setApplying(true);
    try {
      const nextInput = listInput(next, 1);

      await queryClient.query({
        queryKey: ["tickets", nextInput],
        gcTime: 1000,
        staleTime: 0,
        retry: false,
        queryFn: async ({ signal }) => unwrapSdkResult(await sdk.tickets.list(nextInput, { signal })),
      });

      setApplied(next);
      setPage(1);
      setPanel(undefined);
    } finally {
      setApplying(false);
    }
  }

  const types = typesResource.isSuccess ? typesResource.data.data : [];

  const items = resource.data?.data ?? [];
  const pagination = resource.data?.meta.pagination?.offset;
  const error = resource.error?.message;
  const findType = (id: string) => types.find((type) => type.id === id);

  const results = (
    <div className="min-w-0 space-y-3">
      {error && (
        <Alert variant="destructive">
          <AlertTitle>Unable to load tickets</AlertTitle>
          <AlertDescription>
            {error}
            <Button variant="outline" className="mt-3" onClick={() => void resource.refetch()}>
              Try again
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {!error && resource.isPending && (
        <div role="status" className="rounded-lg border p-12 text-center text-sm text-muted-foreground">
          Loading tickets…
        </div>
      )}
      {!error && resource.isSuccess && items.length === 0 && (
        <div className="flex min-h-72 flex-col items-center justify-center gap-3 rounded-lg border p-8 text-center">
          <ClipboardList className="size-9 text-muted-foreground" />
          <h2 className="font-semibold">{page > 1 ? "This page is empty" : "No tickets found"}</h2>
          <p className="max-w-sm text-sm text-muted-foreground">
            {page > 1
              ? "The matching results may have changed. Return to a previous page without changing filters."
              : "Try changing your filters or create a ticket to get started."}
          </p>
          {page > 1 ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setPage((value) => Math.max(1, value - 1))}>
                Previous
              </Button>
              <Button variant="outline" onClick={() => setPage(1)}>
                First page
              </Button>
            </div>
          ) : (
            <>
              {clearFailed && (
                <Alert variant="destructive">
                  <AlertTitle>Unable to clear filters</AlertTitle>
                  <AlertDescription>Your applied filters are unchanged. Try again.</AlertDescription>
                </Alert>
              )}
              <Button
                variant="outline"
                disabled={applying}
                onClick={() => {
                  void applySearch({ ...applied, filter: emptyFilter }).catch(() => setClearFailed(true));
                }}
              >
                Clear filters
              </Button>
            </>
          )}
        </div>
      )}
      {!error && resource.isSuccess && items.length > 0 && (
        <div className="overflow-hidden rounded-lg border">
          <div className="hidden lg:block">
            <Table>
              <TableHeader className="bg-accent">
                <TableRow>
                  <TableHead className="pl-4">Title</TableHead>
                  {visibleColumns.has("Status") && <TableHead>Status</TableHead>}
                  {visibleColumns.has("Type") && <TableHead>Type</TableHead>}
                  {visibleColumns.has("Updated") && <TableHead>Updated</TableHead>}
                  <TableHead>
                    <span className="sr-only">Open</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.id} className="h-11">
                    <TableCell className="max-w-sm whitespace-normal pl-4 font-medium">
                      <Link className="flex items-center gap-3 hover:text-primary" href={ticketPath(item.id)}>
                        <ClipboardList className="size-4 shrink-0 text-muted-foreground" />
                        {item.title}
                      </Link>
                    </TableCell>
                    {visibleColumns.has("Status") && (
                      <TableCell>
                        <Badge variant="secondary" className="rounded-md">
                          {item.status}
                        </Badge>
                      </TableCell>
                    )}
                    {visibleColumns.has("Type") && (
                      <TableCell>
                        <TicketTypeBadge type={findType(item.ticketTypeId)} />
                      </TableCell>
                    )}
                    {visibleColumns.has("Updated") && (
                      <TableCell className="text-muted-foreground">{date.format(new Date(item.updatedAt))}</TableCell>
                    )}
                    <TableCell>
                      <Link
                        href={ticketPath(item.id)}
                        aria-label={"Open " + item.title}
                        className={linkButtonVariants("ghost", undefined, "md", true)}
                      >
                        <ChevronRight />
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <ul className="divide-y lg:hidden">
            {items.map((item) => (
              <li key={item.id}>
                <Link href={ticketPath(item.id)} className="flex min-h-14 items-center gap-3 px-4 py-2">
                  <ClipboardList className="size-5 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <p className="font-medium">{item.title}</p>
                    {visibleColumns.size > 0 && (
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        {visibleColumns.has("Status") && (
                          <Badge variant="secondary" className="rounded-md">
                            {item.status}
                          </Badge>
                        )}
                        {visibleColumns.has("Type") && <TicketTypeBadge type={findType(item.ticketTypeId)} />}
                        {visibleColumns.has("Updated") && date.format(new Date(item.updatedAt))}
                      </div>
                    )}
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
          {pagination && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-2 text-sm text-muted-foreground">
              <span>
                Showing {(pagination.currentPage - 1) * pagination.pageSize + 1}–
                {(pagination.currentPage - 1) * pagination.pageSize + items.length} of {pagination.totalItems} tickets
              </span>
              <div className="flex gap-2">
                <Button variant="outline" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>
                  <ChevronLeft />
                  Previous
                </Button>
                <Button
                  variant="outline"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((value) => value + 1)}
                >
                  Next
                  <ChevronRight />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">Tickets</h1>
        {types.some((type) => type.status === "ACTIVE" && type.currentTemplate) && (
          <Link href={routes.newTicket} className={formLinkVariants()}>
            <Plus />
            Create ticket
          </Link>
        )}
      </div>
      <div className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="grid grid-cols-3 gap-2 sm:order-2 sm:flex" role="group" aria-label="Ticket list controls">
            <TicketFilterPopover
              open={panel === "filter"}
              applying={applying}
              onOpenChange={(open) => changePanel("filter", open)}
              applied={applied.filter}
              types={types}
              onApply={(filter: TicketFilter) => applySearch({ ...applied, filter })}
            />
            <TicketSortPopover
              open={panel === "sort"}
              applying={applying}
              onOpenChange={(open) => changePanel("sort", open)}
              applied={applied.sorts}
              onApply={(sorts: TicketSortRule[]) => applySearch({ ...applied, sorts })}
            />
            <TicketColumns
              model={columns}
              open={panel === "columns"}
              disabled={applying}
              onOpenChange={(open) => changePanel("columns", open)}
            />
          </div>
          {pagination && <p className="text-sm text-muted-foreground">{pagination.totalItems} tickets</p>}
        </div>
        {results}
      </div>
    </section>
  );
}
