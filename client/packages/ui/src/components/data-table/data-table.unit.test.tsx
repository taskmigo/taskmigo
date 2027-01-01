import { createColumnHelper } from "@tanstack/react-table";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { DataTable, type DataTableFeatures } from "./DataTable";
import { Features } from "../../../../../test/tags";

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

test(
  "renders typed columns and custom cells once in the Shadcn table",
  { tags: [Features.People, Features.UiKit] },
  () => {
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
  },
);

test(
  "renders loading, error and empty states without stale records",
  { tags: [Features.People, Features.UiKit] },
  () => {
    const loading = renderToStaticMarkup(<DataTable columns={columns} data={data} status={{ loading: true }} />);

    const error = renderToStaticMarkup(
      <DataTable columns={columns} data={data} status={{ error: "Access denied", retry: () => {} }} />,
    );

    const empty = renderToStaticMarkup(<DataTable columns={columns} data={[]} />);

    expect(loading).toContain("Loading");
    expect(loading).not.toContain("Example record");
    expect(error).toContain("Access denied");
    expect(error).toContain("Try again");
    expect(error).not.toContain("Example record");
    expect(empty).toContain("No results.");
    expect(empty).toContain("<table");
  },
);

test(
  "card layout frames the table, reports the visible range and lists rows with the card renderer",
  { tags: [Features.People, Features.UiKit] },
  () => {
    const markup = renderToStaticMarkup(
      <DataTable
        columns={columns}
        data={data}
        renderCard={({ original }) => <span data-example-card="">{original.name}</span>}
        state={{ pagination: { pageIndex: 1, pageSize: 1 } }}
        onPaginationChange={() => {}}
        rowCount={41}
      />,
    );

    expect(markup).toContain("Showing 2–2 of 41");
    expect(markup.match(/data-example-card/g)).toHaveLength(1);
    expect(markup).toContain("lg:hidden");
  },
);

test(
  "card layout without pagination state starts at the first row",
  { tags: [Features.People, Features.UiKit] },
  () => {
    const markup = renderToStaticMarkup(
      <DataTable columns={columns} data={data} renderCard={() => <span />} rowCount={1} />,
    );

    expect(markup).toContain("Showing 1–1 of 1");
  },
);

test("card layout shows an empty message without rows", { tags: [Features.People, Features.UiKit] }, () => {
  const markup = renderToStaticMarkup(<DataTable columns={columns} data={[]} renderCard={() => <span />} />);

  expect(markup).toContain("No results.");
  expect(markup).not.toContain("Showing");
});

test("the subject names the load states and the card total", { tags: [Features.People, Features.UiKit] }, () => {
  const subject = { plural: "tickets" };

  const loading = renderToStaticMarkup(
    <DataTable columns={columns} data={data} subject={subject} status={{ loading: true }} />,
  );

  const error = renderToStaticMarkup(
    <DataTable columns={columns} data={data} subject={subject} status={{ error: "Denied" }} />,
  );

  const total = renderToStaticMarkup(
    <DataTable columns={columns} data={data} subject={subject} renderCard={() => <span />} rowCount={3} />,
  );

  expect(loading).toContain("Loading tickets…");
  expect(error).toContain("Unable to load tickets");
  expect(error).not.toContain("Try again");
  expect(total).toContain("Showing 1–1 of 3 tickets");
});

test(
  "renders footer start content in the table and card footers",
  { tags: [Features.People, Features.UiKit], meta: { requirement: ["USER-UI-0002"] } },
  () => {
    const footerStart = <span data-selection="">1 selected</span>;

    const table = renderToStaticMarkup(
      <DataTable columns={columns} data={data} rowCount={1} footerStart={footerStart} />,
    );

    const card = renderToStaticMarkup(
      <DataTable columns={columns} data={data} rowCount={1} renderCard={() => <span />} footerStart={footerStart} />,
    );

    expect(table.match(/data-selection=""/g)).toHaveLength(1);
    expect(card.match(/data-selection=""/g)).toHaveLength(1);
  },
);
