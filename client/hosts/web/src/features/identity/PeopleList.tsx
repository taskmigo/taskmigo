"use client";

import { useCallback, useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { PaginationState } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useSDK } from "@taskmigo/sdk-react";
import { Button } from "@taskmigo/ui/Button";
import { DataTable } from "@taskmigo/ui/DataTable";
import { formLinkVariants } from "@taskmigo/ui/Form";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { expressionFilter } from "#/features/shared/list/ExpressionFilterField.tsx";
import { useColumns } from "#/features/shared/list/use-columns.ts";
import { routes } from "#/routes.ts";
import { DeletePeopleDialog } from "./DeletePeopleDialog.tsx";
import { EmptyPage, NoMatches } from "./PeopleEmpty.tsx";
import { PersonCard, type RowSelection } from "./PersonParts.tsx";
import { useZonedTimestamp } from "#/internal/runtime/timezone/UseTimezone.tsx";
import { usePeopleColumns } from "./PeopleColumns.tsx";
import {
  columnIds,
  defaultColumns,
  emptySearch,
  filterInput,
  namesOf,
  optionalColumns,
  sortRules,
  visibilityOf,
  type PeopleColumn,
  type PeopleSearch,
} from "./people-search-model.ts";
import { selectableIds } from "./people-selection.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";

const peopleExpression = expressionFilter("identity.users.list", 'object.status == "ACTIVE"');

function listInput(search: PeopleSearch, page: number, pageSize: number) {
  return {
    page,
    pageSize,
    ...filterInput(search),
    ...(search.sorting.length > 0 && { sorts: sortRules(search.sorting) }),
  };
}

export function PeopleList({ userId }: { userId: string }) {
  const t = useTranslations("people.list");
  const sdk = useSDK();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const [applied, setApplied] = useState<PeopleSearch>(emptySearch);
  const columnModel = useColumns<PeopleColumn>("taskmigo:people-columns:v1:" + userId, optionalColumns, defaultColumns);
  const shown = new Set<string>(columnModel.visible);
  const columnVisibility = visibilityOf(columnModel.visible);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 20 });
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [deleting, setDeleting] = useState(false);

  const input = listInput(applied, pagination.pageIndex + 1, pagination.pageSize);

  const query = useQuery({
    queryKey: ["users", input],
    gcTime: 0,
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.users.list(input, { signal })),
  });

  /** The new search is confirmed by the server before it replaces the applied one. */
  async function applySearch(patch: Partial<PeopleSearch>) {
    const nextInput = listInput({ ...applied, ...patch }, 1, pagination.pageSize);

    await queryClient.query({
      queryKey: ["users", nextInput],
      gcTime: 1000,
      staleTime: 0,
      retry: false,
      queryFn: async ({ signal }) => unwrapSdkResult(await sdk.users.list(nextInput, { signal })),
    });

    apply(patch);
  }

  function apply(patch: Partial<PeopleSearch>) {
    setApplied((previous) => ({ ...previous, ...patch }));
    setSelected(new Set());
  }

  const rows = query.data?.data;
  const selectable = useMemo(() => selectableIds(rows ?? [], userId), [rows, userId]);
  const selectableSet = useMemo(() => new Set(selectable), [selectable]);
  const checked = selectable.filter((id) => selected.has(id));
  const checkedSet = new Set(checked);
  const allChecked = selectable.length > 0 && checked.length === selectable.length;

  const onToggle = useCallback(
    (id: string, next: boolean) =>
      setSelected((current) => {
        const updated = new Set(current);
        if (next) {
          updated.add(id);
        } else {
          updated.delete(id);
        }

        return updated;
      }),
    [],
  );

  const timestamp = useZonedTimestamp((rows ?? []).map((person) => person.retainedAt));
  const rowSelection: RowSelection = { selected, selectable: selectableSet, disabled: deleting, onToggle };

  const columns = usePeopleColumns(
    rowSelection,
    {
      allChecked,
      someChecked: checked.length > 0,
      selectableCount: selectable.length,
      onToggleAll: (next) => setSelected(next ? new Set(selectable) : new Set()),
    },
    timestamp,
  );

  const rowCount = query.data?.meta.pagination?.offset?.totalItems;
  const emptyLater = query.isSuccess && rows?.length === 0 && pagination.pageIndex > 0;
  const filtered = applied.columnFilters.length > 0 || applied.globalFilter.trim() !== "";
  const emptyFiltered = query.isSuccess && rows?.length === 0 && !emptyLater && filtered;
  const people = (rows ?? []).filter((user) => user.id && checkedSet.has(user.id));

  const firstPage = () => setPagination((previous) => ({ ...previous, pageIndex: 0 }));
  let emptyState: ReactNode;
  if (emptyLater) {
    emptyState = (
      <EmptyPage
        onPrevious={() => setPagination((previous) => ({ ...previous, pageIndex: previous.pageIndex - 1 }))}
        onFirst={firstPage}
      />
    );
  } else if (emptyFiltered) {
    emptyState = (
      <NoMatches
        onClear={() => {
          apply({ columnFilters: [], globalFilter: "" });
          firstPage();
        }}
      />
    );
  }

  return (
    <section className="space-y-4">
      <ListHeading
        title={t("title")}
        description={t("description")}
        action={
          <div className="ml-auto flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              className={
                "h-9 min-h-9 gap-2 px-3 text-sm pointer-coarse:min-h-11" +
                (checked.length > 0 ? " border-destructive text-destructive hover:bg-destructive/10" : "")
              }
              disabled={checked.length === 0 || deleting}
              onClick={() => setDeleting(true)}
            >
              {t("delete")}
            </Button>
            <Link href={routes.newPerson} className={formLinkVariants()}>
              <Plus />
              {t("add")}
            </Link>
          </div>
        }
      />
      <DataTable
        columns={columns}
        data={rows}
        subject={{ plural: t("subjectPlural"), singular: t("person") }}
        status={{ loading: query.isPending, error: errorText(query.error), retry: () => void query.refetch() }}
        state={{
          pagination,
          sorting: applied.sorting,
          columnFilters: applied.columnFilters,
          globalFilter: applied.globalFilter,
          columnVisibility,
        }}
        rowCount={rowCount}
        onPaginationChange={(updater) => {
          setSelected(new Set());
          setPagination(updater);
        }}
        onSearchChange={applySearch}
        onColumnVisibilityChange={(updater) => {
          const next = typeof updater === "function" ? updater(columnVisibility) : updater;

          columnModel.update(namesOf(Object.keys(next).filter((id) => next[id])));
        }}
        toolbar={{
          defaultVisible: defaultColumns.map((name) => columnIds[name]),
          expression: peopleExpression,
        }}
        empty={emptyState}
        footerStart={
          <div className="flex items-center gap-2" role="group" aria-label={t("selectedGroup")}>
            <span aria-live="polite">{t("selected", { count: checked.length })}</span>
            {checked.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={deleting}
                onClick={() => setSelected(new Set())}
              >
                {t("clear")}
              </Button>
            )}
          </div>
        }
        renderCard={({ original: person }) => (
          <PersonCard
            person={person}
            selection={rowSelection}
            showEmail={shown.has("Email")}
            showStatus={shown.has("Status")}
          />
        )}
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
