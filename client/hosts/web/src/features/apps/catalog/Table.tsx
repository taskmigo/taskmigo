import { lazy } from "react";
import { z } from "zod";
import {
  tableCard,
  tableColumn,
  tableOpen,
  tableOptions,
  tableSelection,
  tableSort,
  type TableColumn,
  type TableSearchOptions,
} from "../components/table-schema.ts";
import { checkNavigation, type DataSource } from "../definition.ts";
import { iconName } from "../icons.ts";
import { checkOperation, checkPagedOperation } from "../operations.ts";
import { component, translated, type PageContext } from "./Block.tsx";

const ResourceTable = lazy(async () => {
  const { ResourceTable } = await import("../components/ResourceTable.tsx");

  return { default: ResourceTable };
});

/** Refuses a table whose operation cannot do what the page file asks for. */
function checkTableData(
  source: DataSource | undefined,
  paging: "server" | "local" | "none",
  search: TableSearchOptions,
): asserts source is DataSource {
  if (!source) {
    throw new TypeError("ResourceTable needs data");
  }
  const names = Object.keys(source.input ?? {});
  if (paging === "server") {
    const { filters, sorts, unsorted, expression } = search ?? {};
    const parts = [...(typeof filters === "object" ? Object.values(filters) : [filters]), sorts, expression?.input];
    const used = [...parts.filter((name) => name !== undefined), ...Object.keys(unsorted ?? {})];
    checkPagedOperation(source.operation, [...names, ...used]);
  } else if (search) {
    throw new TypeError("A table that has all rows searches them itself");
  } else {
    checkOperation(source.operation, names);
  }
}

/** Checks one column and translates its texts. */
function readColumn(column: TableColumn, context: PageContext): TableColumn {
  const { text, pages } = context;
  const { link, reference, filter } = column;
  if (link) {
    checkNavigation(link, pages, ["row"]);
  }
  if (reference) {
    checkOperation(reference.data.operation, Object.keys(reference.data.input ?? {}));
  }
  const optional = (value: string | undefined) => (value === undefined ? undefined : text(value));

  return {
    ...column,
    label: text(column.label),
    values: translated(column.values, context),
    reference: reference && { ...reference, missing: text(reference.missing) },
    filter: filter && {
      ...filter,
      label: optional(filter.label),
      hint: optional(filter.hint),
      ...(filter.type === "select" && { any: text(filter.any) }),
    },
  };
}

export const resourceTable = component(
  z.strictObject({
    ...tableOptions,
    columns: z.array(tableColumn).min(1),
    subject: z.strictObject({ one: z.string(), many: z.string() }).optional(),
    emptyText: z.string().optional(),
    emptyIcon: iconName.optional(),
    defaultSort: tableSort.optional(),
    open: tableOpen.optional(),
    card: tableCard.optional(),
    selection: tableSelection.optional(),
  }),
  ({ columns, subject, emptyText, defaultSort, selection, search, open, ...options }, context, { source }) => {
    const { text, template, pages } = context;
    checkTableData(source, options.paging, search);
    const fields = new Set(columns.map(({ field }) => field));
    const { title, subtitle = [], details = [], badge } = options.card ?? {};
    const used = [defaultSort?.column, title, ...subtitle, ...details, badge].filter((field) => field !== undefined);
    if (fields.size < columns.length || used.some((field) => !fields.has(field))) {
      throw new TypeError("Each column has its own field, and the table only uses fields of its columns");
    }

    if (open) {
      checkNavigation(open.navigate, pages, ["row"]);
    }

    return (
      <ResourceTable
        {...options}
        source={source}
        pages={pages}
        storageKey={context.storageKey}
        emptyText={emptyText === undefined ? undefined : text(emptyText)}
        subject={subject && { one: text(subject.one), many: text(subject.many) }}
        defaultSort={defaultSort && { ...defaultSort, description: text(defaultSort.description) }}
        search={search}
        selection={
          selection && {
            ...selection,
            label: template(selection.label),
            allLabel: text(selection.allLabel),
            groupLabel: text(selection.groupLabel),
          }
        }
        open={open && { heading: text(open.heading), label: template(open.label), navigate: open.navigate }}
        columns={columns.map((column) => readColumn(column, context))}
      />
    );
  },
  ["data"],
);
