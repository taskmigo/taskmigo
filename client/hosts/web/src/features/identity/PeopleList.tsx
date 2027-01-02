"use client";

import { changeActions, pageActions } from "#/features/shared/ui-access/actions.ts";
import { useShown } from "#/internal/shared/ui-access/ui-access-context.ts";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { PaginationState } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useSDK } from "@taskmigo/sdk-react";
import { Button } from "@taskmigo/ui/Button";
import { DataTable } from "@taskmigo/ui/DataTable";
import { useDialogs } from "@taskmigo/ui/Dialogs";
import { formLinkVariants } from "@taskmigo/ui/Form";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { expressionFilter } from "#/features/shared/list/ExpressionFilterField.tsx";
import { emptySearch, listInput, type ListSearch } from "#/features/shared/list/list-search.ts";
import { DeleteDialog } from "#/features/shared/list/DeleteDialog.tsx";
import { useColumns } from "#/features/shared/list/use-columns.ts";
import { routes } from "#/routes.ts";
import { EmptyPage, NoMatches } from "./PeopleEmpty.tsx";
import { PersonCard, type RowSelection } from "./PersonParts.tsx";
import { usePeopleColumns } from "./PeopleColumns.tsx";
import {
  columnIds,
  defaultColumns,
  namesOf,
  optionalColumns,
  visibilityOf,
  type PeopleColumn,
} from "./people-search-model.ts";
import { useDeletePeople } from "./people-queries.ts";
import { useManagingOrganizations } from "./managing-organizations.ts";
import { selectableIds } from "./people-selection.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";

const peopleExpression = expressionFilter("identity.users.list", 'object.status == "ACTIVE"');

export function PeopleList({ userId }: { userId: string }) {
  const t = useTranslations("people.list");
  const sdk = useSDK();
  const errorText = useErrorText();
  const queryClient = useQueryClient();
  const [applied, setApplied] = useState<ListSearch>(emptySearch);
  const columnModel = useColumns<PeopleColumn>("taskmigo:people-columns:v1:" + userId, optionalColumns, defaultColumns);
  const shown = new Set<string>(columnModel.visible);
  const columnVisibility = visibilityOf(columnModel.visible);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 20 });
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const { open, isOpen } = useDialogs();
  const deletion = useDeletePeople();
  const organizations = useManagingOrganizations();

  const input = listInput(applied, pagination.pageIndex + 1, pagination.pageSize);

  const query = useQuery({
    queryKey: ["users", input],
    gcTime: 0,
    queryFn: async ({ signal }) => unwrapSdkResult(await sdk.users.list(input, { signal })),
  });

  /** The new search is confirmed by the server before it replaces the applied one. */
  async function applySearch(patch: Partial<ListSearch>) {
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

  function apply(patch: Partial<ListSearch>) {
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

  const rowSelection: RowSelection = { selected, selectable: selectableSet, disabled: isOpen, onToggle };

  const canCreate = useShown(pageActions.addPerson);
  const canDelete = useShown(changeActions.deletePeople);

  const columns = usePeopleColumns(
    rowSelection,
    {
      allChecked,
      someChecked: checked.length > 0,
      selectableCount: selectable.length,
      onToggleAll: (next) => setSelected(next ? new Set(selectable) : new Set()),
    },
    canDelete,
    organizations.data,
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

  async function deleteSelected() {
    await open(DeleteDialog, {
      copy: "people.delete",
      items: people,
      remove: deletion.mutateAsync,
      onSettled: (failedIds) => {
        setSelected(new Set(failedIds));
        void query.refetch();
      },
    });
  }

  return (
    <section className="space-y-4">
      <ListHeading
        title={t("title")}
        description={t("description")}
        action={
          (canCreate || canDelete) && (
            <div className="ml-auto flex items-center gap-2">
              {canDelete && (
                <Button
                  type="button"
                  variant="outline"
                  className={
                    "h-9 min-h-9 gap-2 px-3 text-sm pointer-coarse:min-h-11" +
                    (checked.length > 0 ? " border-destructive text-destructive hover:bg-destructive/10" : "")
                  }
                  disabled={checked.length === 0 || isOpen}
                  onClick={() => void deleteSelected()}
                >
                  {t("delete")}
                </Button>
              )}
              {canCreate && (
                <Link href={routes.newPerson} className={formLinkVariants()}>
                  <Plus />
                  {t("add")}
                </Link>
              )}
            </div>
          )
        }
      />
      <DataTable
        columns={columns}
        data={rows}
        subject={{ plural: t("subjectPlural") }}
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
          canDelete && (
            <div className="flex items-center gap-2" role="group" aria-label={t("selectedGroup")}>
              <span aria-live="polite">{t("selected", { count: checked.length })}</span>
              {checked.length > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isOpen}
                  onClick={() => setSelected(new Set())}
                >
                  {t("clear")}
                </Button>
              )}
            </div>
          )
        }
        renderCard={({ original: person }) => (
          <PersonCard
            person={person}
            selection={canDelete ? rowSelection : undefined}
            showEmail={shown.has("Email")}
            showStatus={shown.has("Status")}
          />
        )}
      />
    </section>
  );
}
