"use client";

import {
  columnFilteringFeature,
  columnVisibilityFeature,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
  type ColumnFiltersState,
  type OnChangeFn,
  type PaginationState,
  type Row,
  type RowData,
  type SortingState,
  type ColumnVisibilityState,
} from "@tanstack/react-table";
import type { ReactNode } from "react";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/shadcn/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@taskmigo/shadcn/table";
import { cn } from "cn";
import { Skeleton } from "@taskmigo/shadcn/skeleton";
import { Button } from "../button";
import { useUiLabels } from "../../labels/UiLabels";
import type { UiLabels } from "../../labels/labels";
import { DataTablePager, type Pager } from "./DataTablePager";
import { columnMeta, type DefaultSort, type SortFieldsModel, type ToolbarColumn } from "./data-table-model";
import { DataTableToolbar, type DataTableSearch, type ExpressionFilterSlot } from "./DataTableToolbar";

const features = tableFeatures({
  columnFilteringFeature,
  columnVisibilityFeature,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
});

const emptyRows: never[] = [];

export type DataTableFeatures = typeof features;

/** Server-side table state. Every slice is optional; a control is offered only when its slice and handler exist. */
export interface DataTableState {
  pagination?: PaginationState;
  sorting?: SortingState;
  columnFilters?: ColumnFiltersState;
  /** A free-form query, applied through the toolbar's expression filter mode. */
  globalFilter?: string;
  columnVisibility?: ColumnVisibilityState;
}

export interface DataTableToolbarOptions {
  /** Result count for a complete, unpaged collection. */
  count?: number | undefined;
  /** Optional columns shown before the viewer chooses; Reset restores them. */
  defaultVisible?: readonly string[];
  expression?: ExpressionFilterSlot;
  /** The order used when nothing is applied. */
  defaultSort?: DefaultSort;
  /** Replaces the columns as the sortable fields, for example fields known only to the server. */
  sortFields?: SortFieldsModel;
}

/** What the rows are called, for accessible names, messages and the total. */
export interface DataTableSubject {
  plural: string;
  /** Used for a total of one. Defaults to the plural. */
  singular?: string;
}

export interface DataTableStatus {
  loading?: boolean;
  skeleton?: boolean;
  /** The load error. The table shows it in place of the rows and keeps the toolbar. */
  error?: string | undefined;
  /** Offered with the error. */
  retry?: () => void;
}

interface DataTableProperties<TData extends RowData> {
  columns: ColumnDef<DataTableFeatures, TData>[];
  data: TData[] | undefined;
  subject?: DataTableSubject;
  status?: DataTableStatus;
  state?: DataTableState;
  /** Total rows on the server. Paging is offered when it is known. */
  rowCount?: number | undefined;
  onPaginationChange?: OnChangeFn<PaginationState>;
  onColumnVisibilityChange?: OnChangeFn<ColumnVisibilityState>;
  /**
   * A new sort order, filter or expression, applied together. Rejecting keeps the previous state and the
   * panel open, so a server-validated search is confirmed before it replaces the applied one. The table
   * returns to the first page after an accepted change.
   */
  onSearchChange?: (search: DataTableSearch) => void | Promise<void>;
  toolbar?: DataTableToolbarOptions;
  /** Replaces the table, below the toolbar, when the page has no rows. */
  empty?: ReactNode;
  /** Lists each row with this renderer below the `lg` breakpoint, in a framed card with the pagination inside. */
  renderCard?: (row: Row<DataTableFeatures, TData>) => ReactNode;
  /** Leaves the total out of the toolbar, for tables inside a card whose heading already says what they list. */
  hideCount?: boolean;
  /** Shown at the start of the footer, beside the total, with a fixed footer height so it never shifts the table. */
  footerStart?: ReactNode;
}

function CardFooter({
  first,
  last,
  total,
  itemLabel,
  pager,
  pageSize,
  footerStart,
}: {
  first: number;
  last: number;
  total: number;
  itemLabel: string | undefined;
  pager: Pager;
  pageSize: number | undefined;
  footerStart: ReactNode;
}) {
  const labels = useUiLabels();

  return (
    <div
      className={`flex flex-wrap items-center justify-between border-t px-4 py-2 text-sm text-muted-foreground ${footerStart ? "min-h-14 gap-x-3 gap-y-1" : "gap-3"}`}
    >
      <div className={footerStart ? "flex min-h-8 flex-wrap items-center gap-x-3" : "contents"}>
        <span>{labels.dataTable.showing(first, last, total, itemLabel)}</span>
        {footerStart}
      </div>
      <DataTablePager pager={pager} pageSize={pageSize} />
    </div>
  );
}

type TableApi<TData extends RowData> = ReturnType<typeof useTable<DataTableFeatures, TData>>;

function toolbarColumnsOf<TData extends RowData>(
  table: TableApi<TData>,
  visibility: ColumnVisibilityState | undefined,
): ToolbarColumn[] {
  return table.getAllLeafColumns().flatMap((column) => {
    const meta = columnMeta(column.columnDef);

    return meta.label
      ? [
          {
            id: column.id,
            label: meta.label,
            canSort: column.getCanSort(),
            canHide: column.getCanHide(),
            visible: visibility?.[column.id] !== false,
            filter: meta.filter,
            filterOnly: meta.filterOnly === true,
          },
        ]
      : [];
  });
}

/** The viewer's choice among the hideable columns, as TanStack visibility state. */
function visibilityOf(columns: readonly ToolbarColumn[], visible: readonly string[]): ColumnVisibilityState {
  const shown = new Set(visible);

  return Object.fromEntries(
    columns.filter((column) => column.canHide).map((column) => [column.id, shown.has(column.id)]),
  );
}

function EmptyRow({ span }: { span: number }) {
  const labels = useUiLabels();

  return (
    <TableRow>
      <TableCell colSpan={span} className="h-24 text-center">
        {labels.dataTable.noResults}
      </TableCell>
    </TableRow>
  );
}

function Rows<TData extends RowData>({ table, card }: { table: TableApi<TData>; card: boolean }) {
  const rows = table.getRowModel().rows;
  const cellClass = (index: number) => (card && index === 0 ? "pl-4" : undefined);

  const bodyClass = (column: { columnDef: { meta?: unknown } }, index: number) =>
    cn(cellClass(index), columnMeta(column.columnDef).cellClassName);

  return (
    <Table>
      <TableHeader className={card ? "bg-accent" : "bg-card"}>
        {table.getHeaderGroups().map((headerGroup) => (
          <TableRow key={headerGroup.id}>
            {headerGroup.headers.map((header, index) => (
              <TableHead key={header.id} colSpan={header.colSpan} className={cellClass(index)}>
                {!header.isPlaceholder && <table.FlexRender header={header} />}
              </TableHead>
            ))}
          </TableRow>
        ))}
      </TableHeader>
      <TableBody>
        {rows.length > 0 ? (
          rows.map((row) => (
            <TableRow key={row.id} className={card ? "h-11" : undefined}>
              {row.getVisibleCells().map((cell, index) => (
                <TableCell key={cell.id} className={bodyClass(cell.column, index)}>
                  <table.FlexRender cell={cell} />
                </TableCell>
              ))}
            </TableRow>
          ))
        ) : (
          <EmptyRow span={table.getVisibleLeafColumns().length} />
        )}
      </TableBody>
    </Table>
  );
}

function PlainFooter({
  total,
  pager,
  pageSize,
  footerStart,
}: {
  total: number;
  pager: Pager;
  pageSize: number | undefined;
  footerStart: ReactNode;
}) {
  return (
    <div className={`flex flex-wrap items-center justify-end gap-2 py-4 ${footerStart ? "min-h-16" : ""}`}>
      <div
        className={`mr-auto text-sm text-muted-foreground ${footerStart ? "flex min-h-8 flex-wrap items-center gap-x-3" : ""}`}
      >
        <span>{total} results</span>
        {footerStart}
      </div>
      <DataTablePager pager={pager} pageSize={pageSize} />
    </div>
  );
}

function CardLayout<TData extends RowData>({
  table,
  pagination,
  paged,
  itemLabel,
  renderCard,
  footerStart,
}: {
  table: TableApi<TData>;
  pagination: PaginationState | undefined;
  paged: boolean;
  itemLabel: string | undefined;
  renderCard: ((row: Row<DataTableFeatures, TData>) => ReactNode) | undefined;
  footerStart: ReactNode;
}) {
  const rows = table.getRowModel().rows;
  const { pageIndex, pageSize } = pagination ?? { pageIndex: 0, pageSize: rows.length };
  const first = rows.length === 0 ? 0 : pageIndex * pageSize + 1;

  return (
    <div className="min-w-0 overflow-hidden rounded-lg border">
      <div className={renderCard ? "hidden lg:block" : undefined}>
        <Rows table={table} card />
      </div>
      {renderCard && (
        <ul className="divide-y lg:hidden">
          {rows.map((row) => (
            <li key={row.id}>{renderCard(row)}</li>
          ))}
        </ul>
      )}
      {paged && (
        <CardFooter
          first={first}
          last={pageIndex * pageSize + rows.length}
          total={table.getRowCount()}
          itemLabel={itemLabel}
          pager={table}
          pageSize={pagination?.pageSize}
          footerStart={footerStart}
        />
      )}
    </div>
  );
}

function Content<TData extends RowData>({
  table,
  status,
  subject,
  empty,
  pagination,
  paged,
  renderCard,
  footerStart,
}: {
  table: TableApi<TData>;
  status: DataTableStatus | undefined;
  subject: DataTableSubject | undefined;
  empty: ReactNode;
  pagination: PaginationState | undefined;
  paged: boolean;
  renderCard: ((row: Row<DataTableFeatures, TData>) => ReactNode) | undefined;
  footerStart: ReactNode;
}) {
  const labels = useUiLabels();

  if (status?.error) {
    return (
      <Alert variant="destructive">
        <AlertTitle>{labels.dataTable.unableToLoad(subject?.plural)}</AlertTitle>
        <AlertDescription>
          {status.error}
          {status.retry && (
            <Button variant="outline" onClick={status.retry}>
              {labels.dataTable.tryAgain}
            </Button>
          )}
        </AlertDescription>
      </Alert>
    );
  }
  if (status?.loading) {
    return (
      <div role="status" className="rounded-lg border p-6 text-muted-foreground">
        {labels.dataTable.loading(subject?.plural)}
        {status.skeleton && <Skeleton className="mt-3 h-20" />}
      </div>
    );
  }
  if (empty && table.getRowModel().rows.length === 0) {
    return empty;
  }
  if (renderCard) {
    return (
      <CardLayout
        table={table}
        pagination={pagination}
        paged={paged}
        itemLabel={subject?.plural}
        renderCard={renderCard}
        footerStart={footerStart}
      />
    );
  }

  return (
    <div>
      <div className="overflow-hidden rounded-md border">
        <Rows table={table} card={false} />
      </div>
      {paged && (
        <PlainFooter
          total={table.getRowCount()}
          pager={table}
          pageSize={pagination?.pageSize}
          footerStart={footerStart}
        />
      )}
    </div>
  );
}

function countText(total: number, subject: DataTableSubject, labels: UiLabels) {
  return labels.dataTable.count(total, total === 1 ? (subject.singular ?? subject.plural) : subject.plural);
}

/** Shadcn Table composition with native TanStack Table state and server-side paging, sorting, filtering and columns. */
export function DataTable<TData extends RowData>({
  columns,
  data,
  subject,
  status,
  state,
  rowCount,
  onPaginationChange,
  onColumnVisibilityChange,
  onSearchChange,
  toolbar,
  empty,
  renderCard,
  hideCount,
  footerStart,
}: DataTableProperties<TData>) {
  const labels = useUiLabels();

  const filterOnly = columns.flatMap((column) => {
    const id = column.id ?? ("accessorKey" in column ? String(column.accessorKey) : undefined);

    return id !== undefined && columnMeta(column).filterOnly ? [id] : [];
  });

  const table = useTable({
    features,
    data: data ?? emptyRows,
    columns,
    manualPagination: true,
    manualSorting: true,
    manualFiltering: true,
    state: {
      ...state,
      columnVisibility: { ...state?.columnVisibility, ...Object.fromEntries(filterOnly.map((id) => [id, false])) },
    },
    ...(onPaginationChange && { onPaginationChange }),
    ...(rowCount !== undefined && { rowCount }),
  });

  const toolbarColumns = toolbarColumnsOf(table, state?.columnVisibility);

  async function commit(search: DataTableSearch) {
    await onSearchChange?.(search);
    // A different search starts from the first page.
    onPaginationChange?.((previous) => ({ ...previous, pageIndex: 0 }));
  }

  const total = rowCount ?? toolbar?.count;

  const toolbarView = toolbar && (
    <DataTableToolbar
      columns={toolbarColumns}
      subject={subject?.plural ?? "rows"}
      count={!hideCount && subject && total !== undefined ? countText(total, subject, labels) : undefined}
      sorting={state?.sorting}
      columnFilters={state?.columnFilters}
      globalFilter={state?.globalFilter}
      expression={toolbar.expression}
      defaultSort={toolbar.defaultSort}
      sortFields={toolbar.sortFields}
      visibility={
        onColumnVisibilityChange
          ? {
              defaults: toolbar.defaultVisible ?? [],
              onChange: (visible) => onColumnVisibilityChange(visibilityOf(toolbarColumns, visible)),
            }
          : undefined
      }
      onCommit={onSearchChange ? commit : undefined}
    />
  );

  return (
    <div className="min-w-0 space-y-3">
      {toolbarView}
      <Content
        table={table}
        status={status}
        subject={subject}
        empty={empty}
        pagination={state?.pagination}
        paged={rowCount !== undefined}
        renderCard={renderCard}
        footerStart={footerStart}
      />
    </div>
  );
}
