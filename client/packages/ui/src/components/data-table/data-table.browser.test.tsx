import { createColumnHelper, type PaginationState } from "@tanstack/react-table";
import { cleanup, render } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, test } from "vitest";
import { page } from "vitest/browser";
import { DataTable, type DataTableFeatures } from "./DataTable";
import { Browsers, Features } from "../../../../../test/tags";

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

test(
  "native manual pagination requests the next page and preserves server rows",
  { tags: [Features.UiKit, Browsers.Fine] },
  async () => {
    render(<PagedTable />);

    const previous = page.getByRole("button", { name: "Go to previous page" });
    const next = page.getByRole("button", { name: "Go to next page" });

    await expect.element(previous).toHaveAttribute("aria-disabled", "true");
    await expect.element(page.getByRole("cell", { name: "Server page 1" })).toBeVisible();
    await next.click();
    await expect.element(page.getByRole("cell", { name: "Server page 2" })).toBeVisible();
    await next.click();
    await expect.element(page.getByRole("cell", { name: "Server page 3" })).toBeVisible();
    await expect.element(next).toHaveAttribute("aria-disabled", "true");
    await previous.click();
    await expect.element(page.getByRole("cell", { name: "Server page 2" })).toBeVisible();
  },
);

test(
  "rows per page re-pages from the first page and keeps the chosen size available",
  { tags: [Features.UiKit, Browsers.Fine] },
  async () => {
    render(<PagedTable />);

    await page.getByRole("button", { name: "Go to next page" }).click();
    await expect.element(page.getByRole("cell", { name: "Server page 2" })).toBeVisible();
    await page.getByRole("combobox", { name: "Rows per page" }).click();
    await page.getByRole("option", { name: "50" }).click();

    await expect.element(page.getByRole("cell", { name: "Server page 1" })).toBeVisible();
    await expect.element(page.getByRole("combobox", { name: "Rows per page" })).toMatchTextContent("50");

    await expect
      .element(page.getByRole("button", { name: "Go to next page" }))
      .toHaveAttribute("aria-disabled", "true");
  },
);
