import {
  createColumnHelper,
  type ColumnFiltersState,
  type ColumnVisibilityState,
  type PaginationState,
  type SortingState,
} from "@tanstack/react-table";
import { cleanup, render } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { DataTable, type DataTableFeatures } from "./DataTable";
import type { SortFieldsModel } from "./data-table-model";

type Row = { name: string; username: string; status: string; nick: string };

const columnHelper = createColumnHelper<DataTableFeatures, Row>();

const columns = columnHelper.columns([
  columnHelper.accessor("name", { header: "Name", enableHiding: false, enableSorting: false, meta: { label: "Name" } }),
  columnHelper.accessor("username", { header: "Username", meta: { label: "Username", filter: { kind: "text" } } }),
  columnHelper.accessor("status", {
    header: "Status",
    meta: {
      label: "Status",
      filter: { kind: "select", anyLabel: "Any status", options: [{ value: "ACTIVE", label: "ACTIVE" }] },
    },
  }),
  columnHelper.accessor("nick", {
    header: "Hidden",
    meta: { label: "Hidden", filterOnly: true, filter: { kind: "text" } },
  }),
  columnHelper.accessor((row) => row.nick, {
    id: "computed",
    header: "Computed",
    meta: { label: "Computed", filterOnly: true },
  }),
]);

const data = [{ name: "Ada Lovelace", username: "ada", status: "ACTIVE", nick: "countess" }];

afterEach(cleanup);

function Table({
  reject = false,
  onChanges,
  sortFields,
}: {
  reject?: boolean;
  onChanges?: (changes: unknown[]) => void;
  sortFields?: SortFieldsModel;
}) {
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 3, pageSize: 20 });
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [globalFilter, setGlobalFilter] = useState("");
  const [columnVisibility, setColumnVisibility] = useState<ColumnVisibilityState>({ status: false });

  return (
    <>
      <output data-testid="state">
        {JSON.stringify({ page: pagination.pageIndex, sorting, columnFilters, globalFilter, columnVisibility })}
      </output>
      <DataTable
        columns={columns}
        data={data}
        state={{ pagination, sorting, columnFilters, globalFilter, columnVisibility }}
        onPaginationChange={setPagination}
        onSearchChange={async (search) => {
          if (reject) {
            throw new Error("invalid");
          }
          if (search.sorting) {
            setSorting(search.sorting);
          }
          if (search.columnFilters) {
            setColumnFilters(search.columnFilters);
            onChanges?.([search.columnFilters]);
          }
          if (search.globalFilter !== undefined) {
            setGlobalFilter(search.globalFilter);
          }
        }}
        onColumnVisibilityChange={setColumnVisibility}
        rowCount={1}
        subject={{ plural: "people" }}
        toolbar={{
          ...(sortFields && {
            sortFields,
            defaultSort: { id: "username", desc: false, description: "Default: Username." },
          }),
          defaultVisible: ["username"],
          expression: {
            useEditor: ({ value, onChange }) => ({
              valid: value !== "bad",
              reset: () => {},
              node: <input aria-label="Expression" value={value} onChange={(event) => onChange(event.target.value)} />,
            }),
          },
        }}
      />
    </>
  );
}

function field(name: string) {
  const all = JSON.parse(page.getByTestId("state").element().textContent ?? "{}") as Record<string, unknown>;

  return all[name];
}

function left(element: Element) {
  return element.getBoundingClientRect().left;
}

test(
  "the controls start at the left above the table and the total appears only in the footer",
  { meta: { requirement: ["USER-UI-0001", "TICKET-UI-0001", "TICKET-TYPE-UI-0001"] } },
  async () => {
    render(<Table />);

    const controls = page.getByRole("group", { name: "people list controls" });

    await expect.element(controls).toBeVisible();
    expect(controls.element().textContent).toBe("FilterSortColumns");

    expect(left(page.getByRole("button", { name: "Filter", exact: true }).element())).toBeCloseTo(
      left(page.getByRole("table").element().closest(".border")!),
      0,
    );

    await expect.element(page.getByText("1 results")).toBeVisible();
    expect(document.body.textContent).not.toContain("1 people");
  },
);

test("filter-only columns are never rendered", async () => {
  render(<Table />);

  await expect.element(page.getByRole("columnheader", { name: "Hidden" })).not.toBeInTheDocument();
  await expect.element(page.getByRole("columnheader", { name: "Computed" })).not.toBeInTheDocument();
  await expect.poll(() => document.querySelector("thead")?.textContent).not.toContain("Status");
});

test("columns toggle visibility, lock the unhideable column and reset to the defaults", async () => {
  render(<Table />);

  await page.getByRole("button", { name: "Columns", exact: true }).click();
  await expect.element(page.getByRole("checkbox", { name: "Name (always visible)" })).toBeDisabled();
  await page.getByRole("checkbox", { name: "Status" }).click();
  await expect.poll(() => document.querySelector("thead")?.textContent).toContain("Status");
  await page.getByRole("button", { name: "Reset" }).click();
  await expect.poll(() => document.querySelector("thead")?.textContent).not.toContain("Status");
});

test("sorting applies in priority order and returns to the first page", async () => {
  render(<Table />);

  await page.getByRole("button", { name: "Sort", exact: true }).click();
  await page.getByRole("button", { name: "Add sort" }).click();
  await page.getByRole("combobox", { name: "Sort field 1" }).click();
  await page.getByRole("option", { name: "Username" }).click();
  await page.getByRole("button", { name: "Sort direction 1: Ascending" }).click();
  await page.getByRole("button", { name: "Add sort" }).click();
  await page.getByRole("combobox", { name: "Sort field 2" }).click();
  await page.getByRole("option", { name: "Status" }).click();
  await page.getByRole("button", { name: "Move sort 2 up" }).click();
  await page.getByRole("button", { name: "Apply sorting" }).click();

  await expect
    .poll(() => field("sorting"))
    .toEqual([
      { id: "status", desc: false },
      { id: "username", desc: true },
    ]);

  expect(field("page")).toBe(0);
  await expect.element(page.getByRole("button", { name: "Sort (2)" })).toBeVisible();
});

test("basic filters send trimmed values and expression mode replaces them", async () => {
  const changes: unknown[] = [];
  render(<Table onChanges={(next) => changes.push(...next)} />);

  await page.getByRole("button", { name: "Filter", exact: true }).click();
  await page.getByLabelText("Username").fill(" ada ");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect.poll(() => field("columnFilters")).toEqual([{ id: "username", value: "ada" }]);

  await page.getByRole("button", { name: "Filter (1)" }).click();
  await page.getByRole("tab", { name: "Expression" }).click();
  await page.getByRole("textbox", { name: "Expression" }).fill("bad");
  await expect.element(page.getByRole("button", { name: "Apply filters" })).toBeDisabled();
  await page.getByRole("textbox", { name: "Expression" }).fill('object.status == "ACTIVE"');
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect.poll(() => field("globalFilter")).toBe('object.status == "ACTIVE"');
  expect(field("columnFilters")).toEqual([{ id: "username", value: "ada" }]);

  await page.getByRole("button", { name: "Filter (1)" }).click();
  await page.getByRole("button", { name: "Reset" }).click();
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect.poll(() => field("globalFilter")).toBe("");
  expect(changes.length).toBeGreaterThan(1);
});

test(
  "a rejected confirmation keeps the applied search and the panel open",
  { meta: { testcase: ["TICKET-SCREENS-TC-0003:lERABGil"] } },
  async () => {
    render(<Table reject />);

    await page.getByRole("button", { name: "Filter", exact: true }).click();
    await page.getByLabelText("Username").fill("ada");
    await page.getByRole("button", { name: "Apply filters" }).click();
    await expect.element(page.getByText("Unable to apply filter")).toBeVisible();
    expect(field("columnFilters")).toEqual([]);
    await userEvent.keyboard("{Escape}");
  },
);

test("server sort fields replace the columns and applying the default order sorts nothing", async () => {
  render(
    <Table
      sortFields={{
        fields: [
          { id: "username", label: "username · STRING" },
          { id: "score", label: "score · NUMBER" },
        ],
        state: "ready",
        retry: () => {},
      }}
    />,
  );

  await page.getByRole("button", { name: "Sort", exact: true }).click();
  await expect.element(page.getByLabelText("Sort field 1")).toHaveTextContent("username · STRING");
  await page.getByRole("button", { name: "Apply sorting" }).click();
  await expect.poll(() => field("sorting")).toEqual([]);

  await page.getByRole("button", { name: "Sort", exact: true }).click();
  await page.getByLabelText("Sort field 1").click();
  await page.getByRole("option", { name: "score · NUMBER" }).click();
  await page.getByRole("button", { name: "Apply sorting" }).click();
  await expect.poll(() => field("sorting")).toEqual([{ id: "score", desc: false }]);
});
