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
import { Browsers, Features } from "../../../../../test/tags";

type Row = { name: string; username: string; status: string; nick: string };

const columnHelper = createColumnHelper<DataTableFeatures, Row>();

const columns = columnHelper.columns([
  columnHelper.accessor("name", { header: "Name", enableHiding: false, enableSorting: false, meta: { label: "Name" } }),
  columnHelper.accessor("username", { header: "Username", meta: { label: "Username", filter: { kind: "text" } } }),
  columnHelper.accessor("status", {
    header: "Status",
    meta: {
      label: "Status",
      filter: { kind: "select", anyLabel: "Any status", options: [{ value: "ACTIVE", label: "Working" }] },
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
  {
    tags: [Features.People, Features.Tickets, Features.UiKit, Browsers.Fine],
    meta: { requirement: ["USER-UI-0001", "TICKET-UI-0001", "TICKET-TYPE-UI-0001"] },
  },
  async () => {
    render(<Table />);

    const controls = page.getByRole("group", { name: "people list controls" });

    await expect.element(controls).toBeVisible();
    expect(controls.element().textContent).toBe("FilterSortColumns");

    expect(left(page.getByRole("button", { name: "Filter" }).element())).toBeCloseTo(
      left(page.getByRole("table").element().closest(".border")!),
      0,
    );

    await expect.element(page.getByText("1 results")).toBeVisible();
    expect(document.body.textContent).not.toContain("1 people");
  },
);

test(
  "filter-only columns are never rendered",
  { tags: [Features.People, Features.Tickets, Features.UiKit, Browsers.Fine] },
  async () => {
    render(<Table />);

    await expect.element(page.getByRole("columnheader", { name: "Hidden", exact: false })).not.toBeInTheDocument();
    await expect.element(page.getByRole("columnheader", { name: "Computed", exact: false })).not.toBeInTheDocument();
    await expect.poll(() => document.querySelector("thead")?.textContent).not.toContain("Status");
  },
);

test(
  "columns toggle visibility, lock the unhideable column and reset to the defaults",
  { tags: [Features.People, Features.Tickets, Features.UiKit, Browsers.Fine] },
  async () => {
    render(<Table />);

    await page.getByRole("button", { name: "Columns" }).click();
    await expect.element(page.getByRole("checkbox", { name: "Name (always visible)" })).toBeDisabled();
    await page.getByRole("checkbox", { name: "Status" }).click();
    await expect.poll(() => document.querySelector("thead")?.textContent).toContain("Status");
    await page.getByRole("button", { name: "Reset" }).click();
    await expect.poll(() => document.querySelector("thead")?.textContent).not.toContain("Status");
  },
);

test.each(["Filter", "Sort", "Columns"])(
  "%s opens with the keyboard, and Escape closes it and gives the focus back",
  {
    tags: [Features.People, Features.Tickets, Features.UiKit, Browsers.Fine],
    meta: { requirement: ["USER-UI-0001", "TICKET-UI-0001", "TICKET-TYPE-UI-0001"] },
  },
  async (name) => {
    render(<Table />);
    const control = page.getByRole("button", { name });
    (control.element() as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByRole("dialog")).toBeVisible();
    await userEvent.keyboard("{Escape}");

    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    await expect.element(control).toHaveFocus();
  },
);

test(
  "a select filter starts with any value, and shows the label of the chosen one",
  { tags: [Features.People, Features.Tickets, Features.UiKit, Browsers.Fine] },
  async () => {
    render(<Table />);
    await userEvent.click(page.getByRole("button", { name: "Filter" }));
    const status = page.getByRole("combobox", { name: "Status" });
    await expect.element(status).toMatchTextContent("Any status");
    await userEvent.click(status);
    await userEvent.click(page.getByRole("option", { name: "Working" }));
    await expect.element(status).toMatchTextContent("Working");
    await userEvent.click(page.getByRole("button", { name: "Apply filters" }));

    await expect.poll(() => field("columnFilters")).toEqual([{ id: "status", value: "ACTIVE" }]);
  },
);

test(
  "Cancel drops the filter and the sorting that were not applied",
  {
    tags: [Features.People, Features.Tickets, Features.UiKit, Browsers.Fine],
    meta: { requirement: ["TICKET-TYPE-UI-0001"] },
  },
  async () => {
    render(<Table />);
    const filter = page.getByRole("button", { name: "Filter" });
    const sort = page.getByRole("button", { name: "Sort" });
    const username = page.getByRole("textbox", { name: "Username" });
    const cancel = page.getByRole("button", { name: "Cancel" });
    await userEvent.click(filter);
    await userEvent.fill(username, "grace");
    await userEvent.click(cancel);

    expect(field("columnFilters")).toEqual([]);
    await userEvent.click(filter);
    await expect.element(username).toHaveValue("");
    await userEvent.click(cancel);

    await userEvent.click(sort);
    await userEvent.click(page.getByRole("button", { name: "Add sort" }));
    await userEvent.click(cancel);

    expect(field("sorting")).toEqual([]);
    await userEvent.click(sort);
    await expect.element(page.getByRole("combobox", { name: "Sort field 1", exact: false })).not.toBeInTheDocument();
  },
);

test(
  "sorting applies in priority order and returns to the first page",
  { tags: [Features.People, Features.Tickets, Features.UiKit, Browsers.Fine] },
  async () => {
    render(<Table />);

    await page.getByRole("button", { name: "Sort" }).click();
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
  },
);

test(
  "basic filters send trimmed values and expression mode replaces them",
  { tags: [Features.People, Features.Tickets, Features.UiKit, Browsers.Fine] },
  async () => {
    const changes: unknown[] = [];
    render(<Table onChanges={(next) => changes.push(...next)} />);

    await page.getByRole("button", { name: "Filter" }).click();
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
  },
);

test(
  "a rejected confirmation keeps the applied search and the panel open",
  {
    tags: [Features.People, Features.Tickets, Features.UiKit, Browsers.Fine],
    meta: { testcase: ["TICKET-SCREENS-TC-0003:lERABGil"] },
  },
  async () => {
    render(<Table reject />);

    await page.getByRole("button", { name: "Filter" }).click();
    await page.getByLabelText("Username").fill("ada");
    await page.getByRole("button", { name: "Apply filters" }).click();
    await expect.element(page.getByText("Unable to apply filter")).toBeVisible();
    expect(field("columnFilters")).toEqual([]);
    await userEvent.keyboard("{Escape}");
  },
);

test(
  "server sort fields replace the columns and applying the default order sorts nothing",
  { tags: [Features.People, Features.Tickets, Features.UiKit, Browsers.Fine] },
  async () => {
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

    await page.getByRole("button", { name: "Sort" }).click();
    await expect.element(page.getByLabelText("Sort field 1")).toMatchTextContent("username · STRING");
    await page.getByRole("button", { name: "Apply sorting" }).click();
    await expect.poll(() => field("sorting")).toEqual([]);

    await page.getByRole("button", { name: "Sort" }).click();
    await page.getByLabelText("Sort field 1").click();
    await page.getByRole("option", { name: "score · NUMBER" }).click();
    await page.getByRole("button", { name: "Apply sorting" }).click();
    await expect.poll(() => field("sorting")).toEqual([{ id: "score", desc: false }]);
  },
);
