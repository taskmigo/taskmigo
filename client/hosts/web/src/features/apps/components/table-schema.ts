import { z } from "zod";
import { condition } from "../conditions.ts";
import { dataSource, navigate } from "../definition.ts";
import { iconName } from "../icons.ts";
import { valueFormat } from "./Value.tsx";

const filterTexts = {
  /** Names the filter when that differs from the column. */
  label: z.string().optional(),
  hint: z.string().optional(),
};

/** Another record that a column names by its id. */
export const reference = z.strictObject({
  data: dataSource,
  /** The field of the other record that is shown. */
  label: z.string(),
  /** Shown while the other record is not known. */
  missing: z.string(),
});

export type Reference = z.output<typeof reference>;

export const tableColumn = z.strictObject({
  ...valueFormat,
  label: z.string(),
  reference: reference.optional(),
  /** Shows the initials of the value next to it. */
  avatar: z.boolean().default(false),
  leadingIcon: iconName.optional(),
  /** Opens a page about the row. */
  link: navigate.optional(),
  /** Takes the free width of the table, and wraps. */
  wide: z.boolean().default(false),
  filter: z
    .union([
      z.strictObject({ ...filterTexts, type: z.literal("text") }),
      /** Chooses one of the known values of the column, or one of the records that it refers to. */
      z.strictObject({ ...filterTexts, type: z.literal("select"), any: z.string() }),
    ])
    .optional(),
  sortable: z.boolean().default(false),
  /**
   * `default` columns can be hidden, and `wide` ones are hidden at first on a narrow screen. `optional` columns are
   * hidden until the user chooses them; `filter` columns are never shown.
   */
  shown: z.enum(["always", "default", "wide", "optional", "filter"]).default("default"),
});

export type TableColumn = z.output<typeof tableColumn>;

export const tableOptions = {
  /** Where the rows are inside the data. By default the data is the rows. */
  rows: z.string().optional(),
  /** `local` reads all rows at once and searches them here. `none` also shows them all. */
  paging: z.enum(["server", "local", "none"]).default("server"),
  pageSize: z.number().int().positive().default(20),
  hideCount: z.boolean().default(false),
  /** Lets the user choose columns. */
  chooseColumns: z.boolean().default(false),
  /** Keeps the search of the user when they come back to the page. */
  keepSearch: z.boolean().default(false),
  /** How the operation takes a search. */
  search: z
    .strictObject({
      /** The input field that takes all filters, or the one for each column. */
      filters: z.union([z.string(), z.record(z.string(), z.string())]).optional(),
      sorts: z.string().optional(),
      /** What is sent while the user sorts nothing. */
      unsorted: z.record(z.string(), z.unknown()).default({}),
      expression: z
        .strictObject({
          input: z.string(),
          language: z.string(),
          placeholder: z.string(),
          /** Sorts by every field of the language, instead of the sortable columns. */
          sortFields: z.boolean().default(false),
        })
        .optional(),
    })
    .optional(),
};

export type TableSearchOptions = z.output<typeof tableOptions.search>;

export const tableSort = z.strictObject({
  column: z.string(),
  descending: z.boolean().default(false),
  description: z.string(),
});

/** What a row looks like on a narrow screen. */
export const tableCard = z.strictObject({
  title: z.string(),
  /** The first of these that is shown and has a value stands below the title. */
  subtitle: z.array(z.string()).default([]),
  /** All of these that are shown stand in a row below the title. */
  details: z.array(z.string()).default([]),
  badge: z.string().optional(),
  /** Shows long texts in full, instead of one line of each. */
  wrap: z.boolean().default(false),
});

/** A button at the end of each row that opens a page about it. */
export const tableOpen = z.strictObject({ heading: z.string(), label: z.string(), navigate });

export const tableSelection = z.strictObject({
  /** Names one row, with `{field}` for a field of it. */
  label: z.string(),
  allLabel: z.string(),
  groupLabel: z.string(),
  /** The field that names a row in a confirmation. */
  name: z.string(),
  /** Rows that meet one of these conditions cannot be selected. */
  except: z.array(condition).default([]),
});
