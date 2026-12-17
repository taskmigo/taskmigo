"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createColumnHelper, type PaginationState } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import Link from "next/link";
import type { z } from "zod";
import type { userListEnvelope } from "@taskmigo/protocol";
import { useSDK } from "@taskmigo/sdk-react";
import { Badge, Button, Checkbox, DataTable, formLinkVariants, type DataTableFeatures } from "@taskmigo/ui";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { routes } from "#/routes.ts";
import { DeletePeopleDialog } from "./DeletePeopleDialog.tsx";
import { selectableIds } from "./people-selection.ts";

type User = z.infer<typeof userListEnvelope>["data"][number];

const columnHelper = createColumnHelper<DataTableFeatures, User>();

export function PeopleList({ userId }: { userId: string }) {
  const sdk = useSDK();
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 20 });
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [deleting, setDeleting] = useState(false);

  const query = useQuery({
    queryKey: ["users", pagination],
    gcTime: 0,
    queryFn: async ({ signal }) =>
      unwrapSdkResult(
        await sdk.users.list({ page: pagination.pageIndex + 1, pageSize: pagination.pageSize }, { signal }),
      ),
  });

  const rows = query.data?.data;
  const selectable = useMemo(() => selectableIds(rows ?? [], userId), [rows, userId]);
  const checked = selectable.filter((id) => selected.has(id));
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
            const locked = !id || !selectable.includes(id);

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
        columnHelper.accessor("username", { header: "Username", cell: ({ getValue }) => getValue() ?? "—" }),
        columnHelper.accessor("status", {
          header: "Status",
          cell: ({ getValue }) => <Badge variant="secondary">{getValue() ?? "—"}</Badge>,
        }),
      ]),
    [allChecked, checked.length, deleting, selectable, selected],
  );

  const rowCount = query.data?.meta.pagination?.offset?.totalItems;
  const people = (rows ?? []).filter((user) => user.id && checked.includes(user.id));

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
