"use client";

import { useSyncExternalStore } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { useLocale, useTranslations } from "next-intl";
import { DataTable, type DataTableFeatures, type DataTableSearch, type DataTableStatus } from "@taskmigo/ui/DataTable";
import { Badge } from "@taskmigo/ui/Badge";
import { Button } from "@taskmigo/ui/Button";
import { useColumns } from "#/features/shared/list/use-columns.ts";
import { administrationRows } from "./administration-list";

const compact = "(width < 48rem)";
function subscribe(notify: () => void) {
  const media = globalThis.matchMedia?.(compact);
  media?.addEventListener("change", notify);

  return () => media?.removeEventListener("change", notify);
}

export function LifecycleBadge({ status, label }: { status: string; label: string }) {
  return (
    <Badge variant="secondary" className={status === "ACTIVE" ? "bg-x-success/10 text-x-success" : ""}>
      {label}
    </Badge>
  );
}

export function AdministrationTable<T extends { status: string; key?: string | undefined }>({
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

  const small = useSyncExternalStore(
    subscribe,
    () => globalThis.matchMedia?.(compact).matches ?? false,
    () => true,
  );

  const optional = resource === "ticketFields" ? ["key", "dataType", "status"] : ["key", "status"];
  const defaults = small ? optional.slice(1) : optional;

  const { visible, update } = useColumns(
    "taskmigo." + resource + ".columns." + (small ? "compact" : "wide"),
    optional,
    defaults,
  );

  const shown = new Set(visible);
  const columnVisibility = Object.fromEntries(optional.map((id) => [id, shown.has(id)]));
  // Keep only the viewer's search in the session cache. Resource queries recheck permissions on return.
  const client = useQueryClient();
  const queryKey = ["ticketAdministration", resource];

  const { data: search } = useQuery<DataTableSearch>({
    queryKey,
    enabled: false,
    initialData: { sorting: [], columnFilters: [] },
  });

  function commit(patch: DataTableSearch) {
    client.setQueryData(queryKey, { ...search, ...patch });
  }
  const rows = status.error || status.loading ? undefined : data && administrationRows(data, search, locale);

  return (
    <DataTable
      columns={columns}
      data={rows}
      status={status}
      subject={{ plural: t(resource), singular: t(resource === "ticketTypes" ? "ticketType" : "ticketField") }}
      toolbar={{
        defaultVisible: defaults,
        defaultSort: { id: "key", desc: false, description: t("defaultSort") },
        count: rows?.length,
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
