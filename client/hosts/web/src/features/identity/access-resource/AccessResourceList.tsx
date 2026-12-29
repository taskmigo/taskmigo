"use client";

import { useShown } from "#/internal/shared/ui-access/ui-access-context.ts";
import { useQuery } from "@tanstack/react-query";
import { createColumnHelper, type PaginationState } from "@tanstack/react-table";
import { useSDK } from "@taskmigo/sdk-react";
import { Button } from "@taskmigo/ui/Button";
import { Checkbox } from "@taskmigo/ui/Checkbox";
import { DataTable, type DataTableFeatures } from "@taskmigo/ui/DataTable";
import { useDialogs } from "@taskmigo/ui/Dialogs";
import { formLinkVariants } from "@taskmigo/ui/Form";
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { DeleteDialog } from "#/features/shared/list/DeleteDialog.tsx";
import { ListHeading } from "#/internal/shared/resources/ListHeading.tsx";
import { unwrapSdkResult } from "#/internal/shared/resources/sdk-result.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { EmptyPage } from "../PeopleEmpty.tsx";
import { useAccessPlace, useAccessResourceParts, useAccessResourcePaths } from "./access-place.ts";
import { useDeleteAccessResources } from "./access-resource-queries.ts";
import type { AccessResourceKind } from "./access-resource.ts";
import { AccessResourceIcon, accessResourceIcons, ManagedBadge } from "./AccessResourceParts.tsx";

type Row = {
  id?: string | null | undefined;
  code?: string | null | undefined;
  displayName?: string | null | undefined;
  description?: string | null | undefined;
  managed?: boolean | null | undefined;
};

const columnHelper = createColumnHelper<DataTableFeatures, Row>();

/** One installed with the product cannot be deleted, so it cannot be selected either. */
const deletableIds = (rows: readonly Row[]) => rows.flatMap(({ id, managed }) => (id && !managed ? [id] : []));

function ResourceName({ kind, row }: { kind: AccessResourceKind; row: Row }) {
  const { detail } = useAccessResourcePaths(kind);
  const name = row.displayName ?? "—";

  return (
    <span className="flex min-w-0 items-center gap-2 font-medium">
      {row.id ? (
        <Link href={detail(row.id)} className="min-w-0 truncate rounded-sm hover:underline focus-visible:underline">
          {name}
        </Link>
      ) : (
        name
      )}
      {row.managed && <ManagedBadge />}
    </span>
  );
}

/** Lists the Groups or Roles, opens each one, and deletes the selected ones. */
export function AccessResourceList({ kind }: { kind: AccessResourceKind }) {
  const t = useTranslations("accessResources");
  const sdk = useSDK();
  const errorText = useErrorText();
  const deletion = useDeleteAccessResources(kind);
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 20 });
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const { open, isOpen } = useDialogs();
  const { create } = useAccessResourcePaths(kind);
  const { organizationId, readOnly } = useAccessPlace();
  const parts = useAccessResourceParts(kind);
  const canCreate = useShown(parts.create) && !readOnly;
  const canDelete = useShown(parts.delete);

  const query = useQuery({
    queryKey: [kind, "list", pagination],
    gcTime: 0,
    queryFn: async ({ signal }) =>
      unwrapSdkResult(
        await sdk[kind].list({ page: pagination.pageIndex + 1, pageSize: pagination.pageSize }, { signal }),
      ),
  });

  const rows: Row[] | undefined = query.data?.data;
  const deletable = useMemo(() => (readOnly ? [] : deletableIds(rows ?? [])), [rows, readOnly]);
  const items = readOnly ? [] : (rows ?? []).filter(({ id, managed }) => id && !managed && selected.has(id));

  const columns = useMemo(() => {
    const allChecked = deletable.length > 0 && deletable.every((id) => selected.has(id));
    const someChecked = deletable.some((id) => selected.has(id));

    const all = columnHelper.columns([
      columnHelper.display({
        id: "select",
        header: () => (
          <Checkbox
            aria-label={t("selectAll")}
            checked={allChecked}
            indeterminate={someChecked && !allChecked}
            disabled={deletable.length === 0 || isOpen}
            onCheckedChange={(next) => setSelected(next ? new Set(deletable) : new Set())}
          />
        ),
        cell: ({ row }) => (
          <RowCheckbox row={row.original} selected={selected} disabled={isOpen} onChange={setSelected} />
        ),
      }),
      columnHelper.accessor("displayName", {
        header: t("name"),
        cell: ({ row }) => (
          <span className="flex items-center gap-3">
            <AccessResourceIcon kind={kind} />
            <ResourceName kind={kind} row={row.original} />
          </span>
        ),
      }),
      columnHelper.accessor("code", {
        header: t("code"),
        cell: ({ getValue }) => <span className="break-all">{getValue() ?? "—"}</span>,
      }),
      columnHelper.accessor("description", {
        header: t("description"),
        cell: ({ getValue }) => <span className="line-clamp-2 whitespace-normal">{getValue() || "—"}</span>,
      }),
    ]);

    return canDelete ? all : all.filter((column) => column.id !== "select");
  }, [kind, deletable, selected, isOpen, canDelete, t]);

  let empty: ReactNode;
  if (query.isSuccess && rows?.length === 0 && pagination.pageIndex > 0) {
    empty = (
      <EmptyPage
        icon={accessResourceIcons[kind]}
        description={t(`${kind}.emptyPage`)}
        onPrevious={() => setPagination((previous) => ({ ...previous, pageIndex: previous.pageIndex - 1 }))}
        onFirst={() => setPagination((previous) => ({ ...previous, pageIndex: 0 }))}
      />
    );
  }

  async function deleteSelected() {
    await open(DeleteDialog, {
      copy: `accessResources.${kind}.delete`,
      items,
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
        title={t(organizationId ? `${kind}.organizationTitle` : `${kind}.title`)}
        description={t(organizationId ? `${kind}.organizationSubtitle` : `${kind}.subtitle`)}
        action={
          !readOnly &&
          (canCreate || canDelete) && (
            <div className="ml-auto flex items-center gap-2">
              {canDelete && (
                <Button
                  type="button"
                  variant="outline"
                  className={
                    "h-9 min-h-9 gap-2 px-3 text-sm pointer-coarse:min-h-11" +
                    (items.length > 0 ? " border-destructive text-destructive hover:bg-destructive/10" : "")
                  }
                  disabled={items.length === 0 || isOpen}
                  onClick={() => void deleteSelected()}
                >
                  {t("delete")}
                </Button>
              )}
              {canCreate && (
                <Link href={create} className={formLinkVariants()}>
                  <Plus />
                  {t(`${kind}.add`)}
                </Link>
              )}
            </div>
          )
        }
      />
      <DataTable
        columns={columns}
        data={rows}
        subject={{ plural: t(`${kind}.subject`) }}
        status={{ loading: query.isPending, error: errorText(query.error), retry: () => void query.refetch() }}
        state={{ pagination }}
        rowCount={query.data?.meta.pagination?.offset?.totalItems}
        onPaginationChange={(updater) => {
          setSelected(new Set());
          setPagination(updater);
        }}
        empty={empty}
        footerStart={
          canDelete && (
            <div className="flex items-center gap-2" role="group" aria-label={t(`${kind}.selectedList`)}>
              <span aria-live="polite">{t("selected", { count: items.length })}</span>
              {items.length > 0 && (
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
        renderCard={({ original: row }) => (
          <div className="flex min-h-16 items-center gap-3 px-4 py-2">
            {canDelete && <RowCheckbox row={row} selected={selected} disabled={isOpen} onChange={setSelected} />}
            <AccessResourceIcon kind={kind} />
            <div className="min-w-0 flex-1">
              <ResourceName kind={kind} row={row} />
              <p className="truncate text-xs text-muted-foreground">{row.description || row.code}</p>
            </div>
          </div>
        )}
      />
    </section>
  );
}

function RowCheckbox({
  row,
  selected,
  disabled,
  onChange,
}: {
  row: Row;
  selected: ReadonlySet<string>;
  disabled: boolean;
  onChange: (update: (current: ReadonlySet<string>) => ReadonlySet<string>) => void;
}) {
  const t = useTranslations("accessResources");
  const { id, managed, displayName } = row;
  const { readOnly } = useAccessPlace();
  const locked = !id || managed === true || readOnly;

  return (
    <Checkbox
      aria-label={t("select", { name: displayName ?? "" })}
      checked={!locked && selected.has(id)}
      disabled={locked || disabled}
      onCheckedChange={(next) => {
        if (locked) {
          return;
        }

        onChange((current) => {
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
}
