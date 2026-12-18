"use client";

import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createColumnHelper, type PaginationState } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import Link from "next/link";
import type { z } from "zod";
import type { userListEnvelope } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { Badge } from "@taskmigo/ui/Badge";
import { Button } from "@taskmigo/ui/Button";
import { Checkbox } from "@taskmigo/ui/Checkbox";
import { DataTable, type DataTableFeatures } from "@taskmigo/ui/DataTable";
import { formLinkVariants } from "@taskmigo/ui/Form";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { ColumnsPopover } from "#/features/shared/list/ColumnsPopover.tsx";
import { SortPopover } from "#/features/shared/list/SortPopover.tsx";
import { useColumns } from "#/features/shared/list/use-columns.ts";
import { routes } from "#/routes.ts";
import { PeopleFilterPopover } from "./PeopleFilter.tsx";
import {
  defaultColumns,
  emptySearch,
  filterCount,
  filterInput,
  optionalColumns,
  type PeopleColumn,
  type PeopleSearch,
} from "./people-search-model.ts";
import { DeletePeopleDialog } from "./DeletePeopleDialog.tsx";
import { selectableIds } from "./people-selection.ts";

type User = z.infer<typeof userListEnvelope>["data"][number];

const columnHelper = createColumnHelper<DataTableFeatures, User>();

function listInput(search: PeopleSearch, page: number) {
  return {
    page,
    pageSize: 20,
    ...filterInput(search.filter),
    ...(search.sorts.length > 0 && { sorts: search.sorts }),
  };
}

type Panel = "filter" | "sort" | "columns";

export function PeopleList({ userId }: { userId: string }) {
  const sdk = useSDK();
  const queryClient = useQueryClient();
  const [applied, setApplied] = useState<PeopleSearch>(emptySearch);
  const [panel, setPanel] = useState<Panel>();
  const [applying, setApplying] = useState(false);
  const columnModel = useColumns<PeopleColumn>("taskmigo:people-columns:v1:" + userId, optionalColumns, defaultColumns);
  const shown = new Set<string>(columnModel.visible);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 20 });
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [deleting, setDeleting] = useState(false);

  const input = listInput(applied, pagination.pageIndex + 1);

  const query = useQuery({
    queryKey: ["users", input],
    gcTime: 0,
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.users.list(input, { signal })),
  });

  function changePanel(name: Panel, open: boolean) {
    if (applying) {
      return;
    }

    setPanel((previous) => {
      if (open) {
        return name;
      }

      return previous === name ? undefined : previous;
    });
  }

  /** The new search is confirmed by the server before it replaces the applied one. */
  async function applySearch(next: PeopleSearch) {
    setApplying(true);
    try {
      const nextInput = listInput(next, 1);

      await queryClient.query({
        queryKey: ["users", nextInput],
        gcTime: 1000,
        staleTime: 0,
        retry: false,
        queryFn: async ({ signal }) => unwrapSdkResult(await sdk.users.list(nextInput, { signal })),
      });

      setApplied(next);
      setPagination((previous) => ({ ...previous, pageIndex: 0 }));
      setSelected(new Set());
      setPanel(undefined);
    } finally {
      setApplying(false);
    }
  }

  const rows = query.data?.data;
  const selectable = useMemo(() => selectableIds(rows ?? [], userId), [rows, userId]);
  const selectableSet = useMemo(() => new Set(selectable), [selectable]);
  const checked = selectable.filter((id) => selected.has(id));
  const checkedSet = new Set(checked);
  const allChecked = selectable.length > 0 && checked.length === selectable.length;

  const columns = useMemo(
    () =>
      columnHelper.columns([
        columnHelper.display({
          id: "select",
          header: () => (
            <Checkbox
              aria-label="Select all people on this page"
              checked={allChecked}
              indeterminate={checked.length > 0 && !allChecked}
              disabled={selectable.length === 0 || deleting}
              onCheckedChange={(next) => setSelected(next ? new Set(selectable) : new Set())}
            />
          ),
          cell: ({ row }) => {
            const { id, displayName } = row.original;
            const locked = !id || !selectableSet.has(id);

            return (
              <Checkbox
                aria-label={"Select " + (displayName ?? "person")}
                checked={!locked && selected.has(id)}
                disabled={locked || deleting}
                onCheckedChange={(next) => {
                  if (locked) {
                    return;
                  }

                  setSelected((current) => {
                    const updated = new Set(current);
                    if (next) {
                      updated.add(id);
                    } else {
                      updated.delete(id);
                    }

                    return updated;
                  });
                }}
              />
            );
          },
        }),
        columnHelper.accessor("displayName", { header: "Name", cell: ({ getValue }) => getValue() ?? "—" }),
        ...(shown.has("Username")
          ? [columnHelper.accessor("username", { header: "Username", cell: ({ getValue }) => getValue() ?? "—" })]
          : []),
        ...(shown.has("Email")
          ? [
              columnHelper.accessor((user) => user.emails?.join(", "), {
                id: "emails",
                header: "Email",
                cell: ({ getValue }) => getValue() || "—",
              }),
            ]
          : []),
        ...(shown.has("Status")
          ? [
              columnHelper.accessor("status", {
                header: "Status",
                cell: ({ getValue }) => <Badge variant="secondary">{getValue() ?? "—"}</Badge>,
              }),
            ]
          : []),
        ...(shown.has("Retained at")
          ? [columnHelper.accessor("retainedAt", { header: "Retained at", cell: ({ getValue }) => getValue() ?? "—" })]
          : []),
      ]),
    // `shown` is derived from the stored column names.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    [allChecked, checked.length, deleting, selectable, selectableSet, selected, columnModel.visible],
  );

  const rowCount = query.data?.meta.pagination?.offset?.totalItems;
  const emptyLater = query.isSuccess && rows?.length === 0 && pagination.pageIndex > 0;
  const emptyFiltered = query.isSuccess && rows?.length === 0 && !emptyLater && filterCount(applied.filter) > 0;
  const people = (rows ?? []).filter((user) => user.id && checkedSet.has(user.id));

  return (
    <section className="space-y-6">
      <ListHeading
        title="People"
        description="People in your workspace."
        action={
          <Link href={routes.newPerson} className={formLinkVariants()}>
            <Plus />
            Add person
          </Link>
        }
      />
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="grid grid-cols-3 gap-2 sm:order-2 sm:flex" role="group" aria-label="People list controls">
          <PeopleFilterPopover
            open={panel === "filter"}
            applying={applying}
            onOpenChange={(open) => changePanel("filter", open)}
            applied={applied.filter}
            onApply={(filter) => applySearch({ ...applied, filter })}
          />
          <SortPopover
            open={panel === "sort"}
            applying={applying}
            onOpenChange={(open) => changePanel("sort", open)}
            context="identity.users.list"
            label="Sort people"
            formLabel="People sorting"
            applied={applied.sorts}
            defaultDescription="Default: identity order."
            onApply={(sorts) => applySearch({ ...applied, sorts })}
          />
          <ColumnsPopover
            locked="Name"
            columns={optionalColumns}
            defaults={defaultColumns}
            model={columnModel}
            open={panel === "columns"}
            disabled={applying}
            onOpenChange={(open) => changePanel("columns", open)}
          />
        </div>
      </div>
      {checked.length > 0 && (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Selected people">
          <p className="mr-auto text-sm" aria-live="polite">
            {checked.length} selected
          </p>
          <Button type="button" variant="ghost" size="sm" disabled={deleting} onClick={() => setSelected(new Set())}>
            Clear
          </Button>
          <Button type="button" variant="destructive" size="sm" onClick={() => setDeleting(true)}>
            Delete
          </Button>
        </div>
      )}
      {emptyLater && (
        <div className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-lg border p-8 text-center">
          <p>This page has no people.</p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPagination((previous) => ({ ...previous, pageIndex: previous.pageIndex - 1 }))}
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPagination((previous) => ({ ...previous, pageIndex: 0 }))}
            >
              First page
            </Button>
          </div>
        </div>
      )}
      {emptyFiltered && (
        <div className="flex min-h-48 flex-col items-center justify-center gap-3 rounded-lg border p-8 text-center">
          <p>No people match this filter.</p>
          <Button
            type="button"
            variant="outline"
            disabled={applying}
            onClick={() => void applySearch({ ...applied, filter: emptySearch.filter }).catch(() => {})}
          >
            Clear filters
          </Button>
        </div>
      )}
      {!emptyLater && !emptyFiltered && (
        <DataTable
          columns={columns}
          data={rows}
          loading={query.isPending}
          error={query.error?.message}
          onRetry={() => void query.refetch()}
          state={{ pagination }}
          onPaginationChange={(updater) => {
            setSelected(new Set());
            setPagination(updater);
          }}
          rowCount={rowCount}
        />
      )}
      <DeletePeopleDialog
        open={deleting}
        people={people}
        onOpenChange={setDeleting}
        onSettled={(failedIds) => {
          setSelected(new Set(failedIds));
          void query.refetch();
        }}
      />
    </section>
  );
}
