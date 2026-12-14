import { createColumnHelper } from "@tanstack/react-table";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { DataTable, type DataTableFeatures } from "./DataTable";

type Row = { name: string; status: string };

const columnHelper = createColumnHelper<DataTableFeatures, Row>();

const columns = columnHelper.columns([
  columnHelper.accessor("name", {
    header: "Name",
    cell: ({ getValue }) => <strong data-example-cell="">{getValue()}</strong>,
  }),
  columnHelper.accessor("status", { header: "Status" }),
]);

const data = [{ name: "Example record", status: "Active" }];

test("renders typed columns and custom cells once in the Shadcn table", () => {
  const markup = renderToStaticMarkup(
    <DataTable
      columns={columns}
      data={data}
      state={{ pagination: { pageIndex: 0, pageSize: 20 } }}
      onPaginationChange={() => {}}
      rowCount={41}
    />,
  );

  expect(markup).toContain("<table");
  expect(markup).toContain('data-slot="table-container"');
  expect(markup).toMatch(/<thead[^>]*class="[^"]*\bbg-card\b[^"]*"/);
  expect(markup).toContain("overflow-x-auto");
  expect(markup).not.toContain("<dl");
  expect(markup.match(/data-example-cell=""/g)).toHaveLength(1);
  expect(markup).toContain("Example record");
  expect(markup).toContain("41 results");
  expect(markup).toContain("Previous");
  expect(markup).toContain("Next");
});

test("renders loading, error and empty states without stale records", () => {
  const loading = renderToStaticMarkup(<DataTable columns={columns} data={data} loading />);

  const error = renderToStaticMarkup(
    <DataTable columns={columns} data={data} error="Access denied" onRetry={() => {}} />,
  );

  const empty = renderToStaticMarkup(<DataTable columns={columns} data={[]} />);

  expect(loading).toContain("Loading");
  expect(loading).not.toContain("Example record");
  expect(error).toContain("Access denied");
  expect(error).toContain("Try again");
  expect(error).not.toContain("Example record");
  expect(empty).toContain("No results.");
  expect(empty).toContain("<table");
});
