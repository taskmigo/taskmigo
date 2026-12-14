import { createColumnHelper, type PaginationState } from "@tanstack/react-table";
import { cleanup, render } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, test } from "vitest";
import { page } from "vitest/browser";
import { DataTable, type DataTableFeatures } from "./DataTable";

type Row = { name: string };

const columnHelper = createColumnHelper<DataTableFeatures, Row>();

const columns = columnHelper.columns([columnHelper.accessor("name", { header: "Name" })]);

afterEach(cleanup);

function PagedTable() {
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 20 });

  return (
    <DataTable
      columns={columns}
      data={[{ name: "Server page " + (pagination.pageIndex + 1) }]}
      state={{ pagination }}
      onPaginationChange={setPagination}
      rowCount={41}
    />
  );
}

test("native manual pagination requests the next page and preserves server rows", async () => {
  render(<PagedTable />);

  const previous = page.getByRole("button", { name: "Previous" });
  const next = page.getByRole("button", { name: "Next" });

  await expect.element(previous).toBeDisabled();
  await expect.element(page.getByRole("cell", { name: "Server page 1" })).toBeVisible();
  await next.click();
  await expect.element(page.getByRole("cell", { name: "Server page 2" })).toBeVisible();
  await next.click();
  await expect.element(page.getByRole("cell", { name: "Server page 3" })).toBeVisible();
  await expect.element(next).toBeDisabled();
  await previous.click();
  await expect.element(page.getByRole("cell", { name: "Server page 2" })).toBeVisible();
});
