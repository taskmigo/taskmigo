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

afterEach(async () => {
  cleanup();
  await page.viewport(1024, 768);
});

const textFilter = (label: string) =>
  columnHelper.accessor((row) => row.nick, {
    id: label.toLowerCase(),
    header: label,
    meta: { label, filterOnly: true, filter: { kind: "text" } },
  });

const manyColumns = columnHelper.columns([
  columnHelper.accessor("name", { header: "Name", meta: { label: "Name" } }),
  textFilter("Region"),
  textFilter("Team"),
  textFilter("Office"),
  textFilter("Title"),
  textFilter("Manager"),
  textFilter("Country"),
  textFilter("City"),
  textFilter("Skill"),
]);

const filterNames = ["Region", "Team", "Office", "Title", "Manager", "Country", "City", "Skill"];

/** A list with more filters than a phone held sideways can show at once. */
function ManyFilters() {
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize: 20 });
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);

  return (
    <DataTable
      columns={manyColumns}
      data={data}
      state={{ pagination, columnFilters }}
      onPaginationChange={setPagination}
      onSearchChange={async (search) => {
        if (search.columnFilters) {
          setColumnFilters(search.columnFilters);
        }
      }}
      rowCount={1}
      subject={{ plural: "people" }}
      toolbar={{}}
    />
  );
}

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

const popup = page.getByRole("dialog");

/** Waits until the popup has finished growing into its place. */
async function settle() {
  await expect.element(popup).toBeVisible();

  await Promise.all(
    popup
      .element()
      .getAnimations({ subtree: true })
      .map((animation) => animation.finished),
  );
}

type Bounds = { top: number; right: number; bottom: number; left: number };

const screenBounds = (): Bounds => ({ top: 0, left: 0, right: innerWidth, bottom: innerHeight });

function isWithin(element: Element, bounds: Bounds) {
  const box = element.getBoundingClientRect();

  return (
    box.top >= bounds.top - 1 &&
    box.left >= bounds.left - 1 &&
    box.bottom <= bounds.bottom + 1 &&
    box.right <= bounds.right + 1
  );
}

/** The controls of the popup that a person can use. */
function controls() {
  return (["button", "textbox", "combobox", "checkbox", "tab"] as const)
    .flatMap((role) => popup.getByRole(role).elements())
    .filter((control) => !control.matches(':disabled, [aria-disabled="true"], [data-disabled]'));
}

/** Each control can be scrolled completely into view, where nothing covers it from a tap. */
function expectEachReachable() {
  for (const control of controls()) {
    control.scrollIntoView({ block: "nearest", inline: "nearest" });
    expect(isWithin(control, popup.element().getBoundingClientRect())).toBe(true);
    expect(isWithin(control, screenBounds())).toBe(true);
    const { x, y, width, height } = control.getBoundingClientRect();
    expect(control.contains(document.elementFromPoint(x + width / 2, y + height / 2))).toBe(true);
  }
}

const sortable: SortFieldsModel = {
  fields: [
    { id: "username", label: "Username" },
    { id: "score", label: "Score" },
    { id: "created", label: "Created" },
    { id: "updated", label: "Updated" },
  ],
  state: "ready",
  retry: () => {},
};

async function addSort(number: number, field: string) {
  await userEvent.click(page.getByRole("button", { name: "Add sort" }));
  await userEvent.click(page.getByRole("combobox", { name: `Sort field ${number}` }));
  await userEvent.click(page.getByRole("option", { name: field }));
}

const openFilter = async () => userEvent.click(page.getByRole("button", { name: "Filter" }));

const openExpression = async () => {
  await openFilter();
  await userEvent.click(page.getByRole("tab", { name: "Expression" }));
};

// The first rule is the default order, by Username.
const openThreeSorts = async () => {
  await userEvent.click(page.getByRole("button", { name: "Sort" }));
  await addSort(2, "Score");
  await addSort(3, "Created");
};

const openColumns = async () => userEvent.click(page.getByRole("button", { name: "Columns" }));

test.each([
  ["Filter in Basic mode", openFilter, "Apply filters"],
  ["Filter in Expression mode", openExpression, "Apply filters"],
  ["Sort with three rules", openThreeSorts, "Apply sorting"],
  ["Columns", openColumns, "Reset"],
])(
  "on a phone held sideways, each control of %s can be reached",
  {
    tags: [Features.Tickets, Features.Search, Features.UiKit, Browsers.Touch],
    meta: { requirement: ["TICKET-UI-0001"], testcase: ["TICKET-SCREENS-TC-0181:B4O51jfX"] },
  },
  async (_, open, last) => {
    await page.viewport(844, 390);
    render(<Table sortFields={sortable} />);
    await open();
    await settle();

    await expect.poll(() => isWithin(popup.element(), screenBounds())).toBe(true);
    popup.element().scrollTop = popup.element().scrollHeight;
    expectEachReachable();
    await userEvent.click(popup.getByRole("button", { name: last }));
  },
);

test.each([
  ["Filter", "Apply filters"],
  ["Sort", "Apply sorting"],
])(
  "a tap outside %s drops its draft and keeps what was applied",
  {
    tags: [Features.Tickets, Features.UiKit, Browsers.Touch],
    meta: { requirement: ["TICKET-UI-0001"], testcase: ["TICKET-SCREENS-TC-0182:pLQ6c7n8"] },
  },
  async (name, apply) => {
    render(
      <>
        <p>Above the list</p>
        <Table sortFields={sortable} />
      </>,
    );

    const open = async () => userEvent.click(page.getByRole("button", { name: new RegExp(`^${name}( \\(1\\))?$`) }));
    const username = page.getByRole("textbox", { name: "Username" });
    const ascending = page.getByRole("button", { name: "Sort direction 1: Ascending" });
    const descending = page.getByRole("button", { name: "Sort direction 1: Descending" });
    const filtering = name === "Filter";

    await open();
    await (filtering ? userEvent.fill(username, "ada") : userEvent.click(ascending));
    await userEvent.click(page.getByRole("button", { name: apply }));
    await expect.element(popup).not.toBeInTheDocument();
    const applied = page.getByTestId("state").element().textContent;

    await open();
    await (filtering ? userEvent.fill(username, "grace") : userEvent.click(descending));
    await userEvent.click(page.getByText("Above the list"));

    await expect.element(popup).not.toBeInTheDocument();
    expect(page.getByTestId("state").element().textContent).toBe(applied);
    await open();
    await (filtering ? expect.element(username).toHaveValue("ada") : expect.element(descending).toBeVisible());
  },
);

test(
  "on a phone held sideways, a long filter stays on the screen, takes every field and counts what was applied",
  {
    tags: [Features.Search, Features.UiKit, Browsers.Touch],
    meta: { requirement: ["QUERY-FR-0001"], testcase: ["SEARCH-TC-0024:4YRHA-K2"] },
  },
  async () => {
    await page.viewport(844, 390);
    render(<ManyFilters />);
    await openFilter();
    await settle();

    await expect.poll(() => isWithin(popup.element(), screenBounds())).toBe(true);
    expect(popup.element().scrollHeight).toBeGreaterThan(popup.element().clientHeight);

    for (const name of filterNames) {
      const box = popup.getByRole("textbox", { name });
      await userEvent.click(box);
      await userEvent.fill(box, name);
      expect(isWithin(box.element(), popup.element().getBoundingClientRect())).toBe(true);
    }

    await userEvent.click(popup.getByRole("button", { name: "Apply filters" }));

    await expect.element(page.getByRole("button", { name: "Filter (8)" })).toBeVisible();
  },
);

test(
  "taps add, reverse, move and remove sort rules, and the list is asked for in the shown order",
  {
    tags: [Features.Search, Features.UiKit, Browsers.Touch],
    meta: { requirement: ["QUERY-SORT-FR-0001"], testcase: ["SEARCH-TC-0025:xDpmZ5-5"] },
  },
  async () => {
    render(<Table sortFields={sortable} />);
    await userEvent.click(page.getByRole("button", { name: "Sort" }));
    // The first rule is the default order, by Username.
    await addSort(2, "Score");
    await userEvent.click(page.getByRole("button", { name: "Sort direction 2: Ascending" }));
    await userEvent.click(page.getByRole("button", { name: "Move sort 2 up" }));
    await addSort(3, "Created");
    await userEvent.click(page.getByRole("button", { name: "Remove sort 2" }));

    await expect.element(page.getByRole("combobox", { name: "Sort field 1" })).toMatchTextContent("Score");
    await expect.element(page.getByRole("combobox", { name: "Sort field 2" })).toMatchTextContent("Created");
    await userEvent.click(page.getByRole("button", { name: "Apply sorting" }));

    await expect
      .poll(() => field("sorting"))
      .toEqual([
        { id: "score", desc: true },
        { id: "created", desc: false },
      ]);
  },
);
