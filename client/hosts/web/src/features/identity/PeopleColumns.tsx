"use client";

import { createColumnHelper } from "@tanstack/react-table";
import type { Organization } from "@taskmigo/protocol";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { Checkbox } from "@taskmigo/ui/Checkbox";
import type { DataTableFeatures } from "@taskmigo/ui/DataTable";
import { OptionalInstant } from "#/features/account/time-zone/Instant.tsx";
import { PersonAvatar, PersonLink, RowCheckbox, StatusBadge, type Person, type RowSelection } from "./PersonParts.tsx";
import { statuses } from "./people-search-model.ts";

const columnHelper = createColumnHelper<DataTableFeatures, Person>();

export interface PageSelection {
  allChecked: boolean;
  someChecked: boolean;
  onToggleAll: (checked: boolean) => void;
}

/** Every column exists for filtering and sorting; the viewer's choice only hides the optional ones. */
export function usePeopleColumns(
  row: RowSelection,
  page: PageSelection & { selectableCount: number },
  /** Whether rows can be selected, which only deleting needs. */
  selecting: boolean,
  /** The choices of the Managed by filter; absent for a viewer who cannot read them. */
  organizations: readonly Organization[] | undefined,
) {
  const { allChecked, someChecked, onToggleAll, selectableCount } = page;
  const { disabled } = row;
  const t = useTranslations("people.columns");
  const statusLabels = useTranslations("people.status");
  const managedBy = useTranslations("people.managedBy");

  return useMemo(
    () =>
      columnHelper
        .columns([
          columnHelper.display({
            id: "select",
            header: () => (
              <Checkbox
                aria-label={t("selectAll")}
                checked={allChecked}
                indeterminate={someChecked && !allChecked}
                disabled={selectableCount === 0 || disabled}
                onCheckedChange={onToggleAll}
              />
            ),
            cell: ({ row: tableRow }) => <RowCheckbox person={tableRow.original} selection={row} />,
          }),
          columnHelper.accessor("displayName", {
            header: t("name"),
            enableHiding: false,
            enableSorting: false,
            meta: { label: t("name") },
            cell: ({ row: tableRow, getValue }) => (
              <span className="flex items-center gap-3 font-medium">
                <PersonAvatar person={tableRow.original} />
                <PersonLink person={tableRow.original}>{getValue() ?? "—"}</PersonLink>
              </span>
            ),
          }),
          // The server filters and sorts first and last names separately; they are never shown as columns.
          columnHelper.accessor("firstName", {
            header: t("firstName"),
            meta: { label: t("firstName"), filterOnly: true, filter: { kind: "text" } },
          }),
          columnHelper.accessor("lastName", {
            header: t("lastName"),
            meta: { label: t("lastName"), filterOnly: true, filter: { kind: "text" } },
          }),
          columnHelper.accessor("username", {
            header: t("username"),
            meta: { label: t("username"), filter: { kind: "text" } },
            cell: ({ getValue }) => getValue() ?? "—",
          }),
          columnHelper.accessor((person) => person.emails?.join(", "), {
            id: "emails",
            header: t("email"),
            enableSorting: false,
            meta: { label: t("email") },
            cell: ({ getValue }) => getValue() || "—",
          }),
          columnHelper.accessor("status", {
            header: t("status"),
            meta: {
              label: t("status"),
              filter: {
                kind: "select",
                anyLabel: t("anyStatus"),
                options: statuses.map((status) => ({ value: status, label: statusLabels(status) })),
              },
            },
            cell: ({ getValue }) => <StatusBadge status={getValue()} />,
          }),
          // Only a filter: the list does not show or sort by who manages an account.
          ...(organizations
            ? [
                columnHelper.display({
                  id: "managedBy",
                  enableColumnFilter: true,
                  meta: {
                    label: managedBy("filter"),
                    filterOnly: true,
                    filter: {
                      kind: "select",
                      anyLabel: managedBy("anyOrganization"),
                      options: organizations.map(({ id, name, status }) => ({
                        value: id,
                        label: status === "ARCHIVED" ? managedBy("archivedName", { name }) : name,
                      })),
                    },
                  },
                }),
              ]
            : []),
          columnHelper.accessor("retainedAt", {
            header: t("retainedAt"),
            meta: { label: t("retainedAt") },
            cell: ({ getValue }) => <OptionalInstant at={getValue()} />,
          }),
        ])
        .filter((column) => selecting || column.id !== "select"),
    // `row` is rebuilt every render; its parts below are what the cells depend on.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    [
      allChecked,
      someChecked,
      onToggleAll,
      selectableCount,
      selecting,
      disabled,
      row.selected,
      row.selectable,
      row.onToggle,
      t,
      statusLabels,
      managedBy,
      organizations,
    ],
  );
}
