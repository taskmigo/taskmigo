"use client";

import type { ColumnDef, PaginationState, RowData } from "@tanstack/react-table";
import type { ResourceEnvelope } from "@taskmigo/protocol";
import { DataTable, type DataTableFeatures } from "@taskmigo/ui/DataTable";
import { UsersRound, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { useSearchQuery } from "#/internal/shared/resources/use-search-query.ts";
import { EmptyPage } from "#/features/identity/PeopleEmpty.tsx";
import { DirectorySearch } from "./DirectoryFilters.tsx";

/**
 * One view of the directory: a search, the choices that narrow it and one page of results with their number. The
 * server decides what is in it.
 */
export function DirectoryList<T extends RowData>({
  scope,
  queryKey,
  read,
  columns,
  card,
  searchLabel,
  subject,
  emptyText,
  emptySearchText,
  narrowed,
  filters,
  icon = UsersRound,
}: {
  /** Names the view, the Organization and whether those below are read. Another one starts anew on the first page. */
  scope: readonly [view: string, organizationId: string, includeDescendants: string];
  /** The choices that narrow the view. */
  queryKey: readonly string[];
  read: (page: number, pageSize: number, search: string, signal: AbortSignal) => Promise<ResourceEnvelope<T[]>>;
  columns: ColumnDef<DataTableFeatures, T>[];
  card: (item: T) => ReactNode;
  searchLabel: string;
  subject: string;
  emptyText: string;
  emptySearchText: string;
  narrowed: boolean;
  /** Choices that narrow the view. Call `onChange` of each with the first page. */
  filters: (firstPage: () => void) => ReactNode;
  icon?: LucideIcon;
}) {
  const t = useTranslations("directory");
  const live = useTranslations("liveSearch");
  const errorText = useErrorText();
  const [search, setSearch] = useState("");
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 20 });
  const firstPage = () => setPagination((previous) => ({ ...previous, pageIndex: 0 }));
  const [shown, setShown] = useState(scope.join("/"));

  if (shown !== scope.join("/")) {
    setShown(scope.join("/"));
    firstPage();
  }

  const { term, data, outdated, searching, error, retry } = useSearchQuery({
    queryKey: ["organization-directory", ...scope, ...queryKey, pagination.pageSize],
    fixed: scope.length + 1,
    search,
    page: pagination.pageIndex + 1,
    read: (text, signal) => read(pagination.pageIndex + 1, pagination.pageSize, text, signal),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <DirectorySearch
          label={searchLabel}
          value={search}
          onChange={(value) => {
            setSearch(value);
            firstPage();
          }}
        />
        {filters(firstPage)}
      </div>
      <p role="status" className="sr-only">
        {searching && live("searching")}
      </p>
      <div inert={outdated} className={`transition-opacity ${searching ? "opacity-50" : ""}`}>
        <DataTable
          columns={columns}
          data={data?.data}
          subject={{ plural: subject }}
          status={{ loading: searching && !data?.data.length, error: errorText(error), retry }}
          state={{ pagination }}
          onPaginationChange={setPagination}
          rowCount={data?.meta.pagination?.offset?.totalItems}
          empty={
            pagination.pageIndex > 0 ? (
              <EmptyPage
                icon={icon}
                description={t("emptyPage")}
                onPrevious={() => setPagination((previous) => ({ ...previous, pageIndex: previous.pageIndex - 1 }))}
                onFirst={firstPage}
              />
            ) : (
              <p className="py-10 text-center text-sm text-muted-foreground">
                {term || narrowed ? emptySearchText : emptyText}
              </p>
            )
          }
          renderCard={({ original }) => <div className="space-y-2 px-4 py-3">{card(original)}</div>}
        />
      </div>
    </div>
  );
}
