import { z } from "zod";
import { condition } from "../conditions.ts";
import { navigate } from "../definition.ts";
import { badgeStyle } from "./StatusBadge.tsx";

export const tableColumn = z.strictObject({
  field: z.string(),
  label: z.string(),
  format: z.enum(["text", "code", "badge"]).default("text"),
  /** The text and color of each value of a badge. */
  badge: badgeStyle.default({ values: {}, tones: {} }),
  /** Shows the initials of the value next to it. */
  avatar: z.boolean().default(false),
  /** Opens a page about the row. */
  link: navigate.optional(),
  filter: z
    .union([
      z.strictObject({ type: z.literal("text") }),
      z.strictObject({ type: z.literal("select"), any: z.string(), values: z.record(z.string(), z.string()) }),
    ])
    .optional(),
  sortable: z.boolean().default(false),
  /** `optional` columns are hidden until the user chooses them; `filter` columns are never shown. */
  shown: z.enum(["always", "default", "optional", "filter"]).default("default"),
});

export type TableColumn = z.output<typeof tableColumn>;

export const tableOptions = {
  /** Where the rows are inside the data. By default the data is the rows. */
  rows: z.string().optional(),
  /** `local` reads all rows at once and searches them here. */
  paging: z.enum(["server", "local"]).default("server"),
  pageSize: z.number().int().positive().default(20),
  hideCount: z.boolean().default(false),
  /** Lets the user choose columns. */
  chooseColumns: z.boolean().default(false),
  /** Names of the input fields of the operation that take filters, sorting and an expression. */
  search: z
    .strictObject({
      filters: z.string().optional(),
      sorts: z.string().optional(),
      expression: z.strictObject({ input: z.string(), language: z.string(), placeholder: z.string() }).optional(),
    })
    .optional(),
};

/** What a row looks like on a narrow screen: the first subtitle that is shown and has a value is used. */
export const tableCard = z.strictObject({
  title: z.string(),
  subtitle: z.array(z.string()).default([]),
  badge: z.string().optional(),
  /** Shows long texts in full, instead of one line of each. */
  wrap: z.boolean().default(false),
});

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
