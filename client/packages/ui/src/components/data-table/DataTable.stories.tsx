import {
  createColumnHelper,
  type ColumnFiltersState,
  type ColumnVisibilityState,
  type PaginationState,
  type SortingState,
} from "@tanstack/react-table";
import { useState } from "react";
import { fn } from "storybook/test";

import preview from "#storybook/preview";

import { Badge } from "../../entries/badge";
import { DataTable, type DataTableFeatures, type DataTableStatus } from "./DataTable";

type Ticket = { key: string; title: string; status: string };

const columnHelper = createColumnHelper<DataTableFeatures, Ticket>();

const columns = columnHelper.columns([
  columnHelper.accessor("key", { header: "Key", enableHiding: false, meta: { label: "Key" } }),
  columnHelper.accessor("title", {
    header: "Title",
    meta: { label: "Title", filter: { kind: "text" } },
  }),
  columnHelper.accessor("status", {
    header: "Status",
    meta: { label: "Status" },
    cell: (cell) => <Badge variant="secondary">{cell.getValue()}</Badge>,
  }),
]);

const tickets: Ticket[] = [
  { key: "WEB-128", title: "Export fails on Safari", status: "In progress" },
  { key: "WEB-131", title: "Explain why the People list is empty", status: "Open" },
  { key: "API-42", title: "Renew each session once across replicas", status: "Done" },
];

const subject = { plural: "tickets", singular: "ticket" };

interface TicketTableProperties {
  data?: Ticket[];
  status?: DataTableStatus;
  toolbar?: boolean;
}

/** The owner keeps the state. Here it does not change the rows, which a server would do. */
function TicketTable({ data = tickets, status = {}, toolbar = false }: TicketTableProperties) {
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 20 });
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [columnVisibility, setColumnVisibility] = useState<ColumnVisibilityState>({});

  return (
    <DataTable
      columns={columns}
      data={data}
      subject={subject}
      status={status}
      rowCount={data.length === 0 ? 0 : 41}
      state={{ pagination, sorting, columnFilters, columnVisibility }}
      onPaginationChange={setPagination}
      onColumnVisibilityChange={setColumnVisibility}
      onSearchChange={(search) => {
        setSorting((current) => search.sorting ?? current);
        setColumnFilters((current) => search.columnFilters ?? current);
      }}
      {...(toolbar ? { toolbar: {} } : {})}
    />
  );
}

const meta = preview.meta({
  title: "components/DataTable",
  component: DataTable<Ticket>,
  args: { columns, data: tickets },
});

export const Paged = meta.story({ render: () => <TicketTable /> });

export const WithToolbar = meta.story({ render: () => <TicketTable toolbar /> });

export const Loading = meta.story({ render: () => <TicketTable status={{ loading: true, skeleton: true }} /> });

export const LoadError = meta.story({
  render: () => <TicketTable status={{ error: "The server did not respond.", retry: fn() }} />,
});

export const Empty = meta.story({ render: () => <TicketTable data={[]} /> });
