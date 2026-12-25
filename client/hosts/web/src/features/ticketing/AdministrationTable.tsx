"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { DataTable, type DataTableFeatures, type DataTableSearch, type DataTableStatus } from "@taskmigo/ui/DataTable";
import { Button } from "@taskmigo/ui/Button";
import { useColumns } from "#/features/shared/list/use-columns.ts";
import { useMediaQuery } from "#/internal/shared/use-media-query.ts";
import { administrationRows } from "./administration-list";

const emptySearch: DataTableSearch = { sorting: [], columnFilters: [] };

export function AdministrationTable<T extends { name: string; status: string; key?: string | undefined }>({
  resource,
  columns,
  data,
  status,
}: {
  resource: "ticketTypes" | "ticketFields";
  columns: ColumnDef<DataTableFeatures, T>[];
  data: T[] | undefined;
  status: DataTableStatus;
}) {
  const t = useTranslations("ticketAdministration");
  const locale = useLocale();

  const small = useMediaQuery("(width < 48rem)", true);

  const optional = resource === "ticketFields" ? ["key", "dataType", "status"] : ["key", "status"];
  const defaults = small ? optional.slice(1) : optional;

  const { visible, update } = useColumns(
    "taskmigo." + resource + ".columns." + (small ? "compact" : "wide"),
    optional,
    defaults,
  );

  const shown = new Set(visible);
  const columnVisibility = Object.fromEntries(optional.map((id) => [id, shown.has(id)]));
  // #671: the search ends with the visit, as in every other list.
  const [search, setSearch] = useState(emptySearch);

  function commit(patch: DataTableSearch) {
    setSearch((previous) => ({ ...previous, ...patch }));
  }

  const rows = status.error || status.loading ? undefined : data && administrationRows(data, search, locale);

  return (
    <DataTable
      columns={columns}
      data={rows}
      status={status}
      subject={{ plural: t(resource) }}
      toolbar={{
        defaultVisible: defaults,
        defaultSort: { id: "key", desc: false, description: t("defaultSort") },
      }}
      state={{ ...search, columnVisibility }}
      onSearchChange={commit}
      onColumnVisibilityChange={(change) => {
        const next = typeof change === "function" ? change(columnVisibility) : change;
        update(optional.filter((id) => next[id] !== false));
      }}
      empty={
        search.columnFilters?.length ? (
          <div className="flex flex-col items-center gap-3 rounded-md border p-6">
            <p role="status">{t("noMatches")}</p>
            <Button variant="outline" onClick={() => commit({ columnFilters: [] })}>
              {t("clear")}
            </Button>
          </div>
        ) : undefined
      }
    />
  );
}
