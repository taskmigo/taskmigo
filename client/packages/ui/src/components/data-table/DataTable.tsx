"use client";

import {
  columnVisibilityFeature,
  rowPaginationFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
  type OnChangeFn,
  type PaginationState,
  type RowData,
} from "@tanstack/react-table";
import { Alert, AlertDescription, AlertTitle } from "@taskmigo/shadcn/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@taskmigo/shadcn/table";
import { Button } from "../button";

const features = tableFeatures({ columnVisibilityFeature, rowPaginationFeature });
const emptyRows: never[] = [];

export type DataTableFeatures = typeof features;

interface DataTableProperties<TData extends RowData> {
  columns: ColumnDef<DataTableFeatures, TData>[];
  data: TData[] | undefined;
  loading?: boolean;
  error?: string | undefined;
  onRetry?: () => void;
  state?: { pagination: PaginationState };
  onPaginationChange?: OnChangeFn<PaginationState>;
  rowCount?: number | undefined;
}

/** Shadcn Table composition with native TanStack Table state and server-side pagination. */
export function DataTable<TData extends RowData>({
  columns,
  data,
  loading,
  error,
  onRetry,
  state,
  onPaginationChange,
  rowCount,
}: DataTableProperties<TData>) {
  const table = useTable({
    features,
    data: data ?? emptyRows,
    columns,
    manualPagination: true,
    ...(state && { state }),
    ...(onPaginationChange && { onPaginationChange }),
    ...(rowCount !== undefined && { rowCount }),
  });

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Unable to load resource</AlertTitle>
        <AlertDescription>
          {error}
          {onRetry && (
            <Button variant="outline" onClick={onRetry}>
              Try again
            </Button>
          )}
        </AlertDescription>
      </Alert>
    );
  }
  if (loading) {
    return (
      <p role="status" className="rounded-lg border p-6 text-muted-foreground">
        Loading…
      </p>
    );
  }

  const rows = table.getRowModel().rows;

  return (
    <div className="min-w-0">
      <div className="overflow-hidden rounded-md border">
        <Table>
          <TableHeader className="bg-card">
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id} colSpan={header.colSpan}>
                    {!header.isPlaceholder && <table.FlexRender header={header} />}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {rows.length > 0 ? (
              rows.map((row) => (
                <TableRow key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      <table.FlexRender cell={cell} />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={table.getVisibleLeafColumns().length} className="h-24 text-center">
                  No results.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      {rowCount !== undefined && (
        <div className="flex flex-wrap items-center justify-end gap-2 py-4">
          <div className="mr-auto text-sm text-muted-foreground">{table.getRowCount()} results</div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            Previous
          </Button>
          <Button variant="outline" size="sm" onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
