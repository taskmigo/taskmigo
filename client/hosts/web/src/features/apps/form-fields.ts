import { z } from "zod";
import { reference } from "./components/table-schema.ts";
import { valueFormat } from "./components/Value.tsx";
import { condition } from "./conditions.ts";
import { dataSource } from "./definition.ts";
import { iconName } from "./icons.ts";

const name = z.string().regex(/^\w+$/);

const picker = z.strictObject({
  operation: z.string(),
  title: z.string(),
  description: z.string(),
  selectedLabel: z.string(),
  searchLabel: z.string(),
  empty: z.string(),
});

/** One kind of records that another one is connected to. */
export const relation = z.strictObject({
  name,
  label: z.string(),
  icon: iconName,
  /** Where the record of the page has the connected records. */
  assigned: z.string().optional(),
  inherited: z.string().optional(),
});

export const relationList = {
  label: z.string(),
  searchLabel: z.string(),
  /** Says where an inherited entry comes from, by the kind of its source. */
  sources: z.record(z.string(), z.string()).default({}),
};

const common = {
  name,
  label: z.string(),
  /** Explains the field below its input. */
  help: z.string().optional(),
  /** Where the record of the page has the value. */
  value: z.string().optional(),
  required: z.boolean().default(false),
};

const options = z.union([
  /** The text of each value. */
  z.record(z.string(), z.string()),
  /** One of the records of a data source. Its id is the value. */
  z.strictObject({
    data: dataSource,
    label: valueFormat.field,
    format: valueFormat.format,
    having: z.array(condition).default([]),
    /** Shown instead of the form while there is nothing to choose. */
    loading: z.string(),
    failed: z.string(),
    empty: z.string(),
  }),
]);

export const formField = z.discriminatedUnion("type", [
  z.strictObject({
    ...common,
    type: z.enum(["text", "email"]),
    /** The value is a list. The field edits its first item, and the others stay. */
    list: z.literal("first").optional(),
    readOnly: z.boolean().default(false),
    /** The text of each known value of a read-only field. */
    values: z.record(z.string(), z.string()).default({}),
    /** A regular expression that the whole text matches. */
    pattern: z.string().optional(),
    maxLength: z.number().int().positive().optional(),
  }),
  z.strictObject({ ...common, type: z.literal("select"), placeholder: z.string().optional(), options }),
  /** A text in every language of the product. English is always required. */
  z.strictObject({ ...common, type: z.literal("localized"), subject: name.optional() }),
  /** The color and icon that a user gives to a record, with a preview. */
  z.strictObject({
    name,
    type: z.literal("appearance"),
    label: z.string(),
    /** The field of the record that the preview shows. */
    title: z.string(),
    iconLabel: z.string(),
    /** The text of each icon. */
    icons: z.record(z.string(), z.string()),
    invalid: z.string(),
    preview: z.string(),
    /** Goes back to the appearance of a new record. */
    reset: z.string(),
  }),
  /** One field for each definition that a record has, such as the custom fields of a team. */
  z.strictObject({
    ...common,
    type: z.literal("dynamic"),
    /** Where the definitions are: in `$record`, or in the record that `$choice` chose in another field. */
    definitions: z.string().regex(/^\$(?:record|choice)(?:\.\w+)+$/),
    /** Texts that are written as Markdown in the main area of a workspace. */
    markdown: z.array(z.string()).default([]),
  }),
  /** Designs the fields of a dynamic form: which ones, their labels and their rules. */
  z.strictObject({ ...common, type: z.literal("schema"), registry: dataSource }),
  /** Shows a value of the record that this form does not change. */
  z.strictObject({
    name,
    type: z.literal("value"),
    label: z.string(),
    show: z.strictObject(valueFormat),
    reference: reference.optional(),
  }),
  /** Chooses records of other kinds, such as the Roles of a User. */
  z.strictObject({
    name,
    type: z.literal("relations"),
    ...relationList,
    relations: z.array(relation.extend({ addLabel: z.string(), picker })).min(1),
  }),
]);

export const formSection = z.strictObject({
  title: z.string().optional(),
  description: z.string().optional(),
  /** Stands beside the main area of a workspace. */
  aside: z.boolean().default(false),
  fields: z.array(formField).min(1),
});

/** A text below the fields, for some records only. */
export const formNote = z.strictObject({ text: z.string(), visible: condition.optional() });

export type FormField = z.output<typeof formField>;
export type FieldOf<T extends FormField["type"]> = Extract<FormField, { type: T }>;
export type FormSection = z.output<typeof formSection>;
export type FormNote = z.output<typeof formNote>;

/** The records that a select field chooses from. */
export function choiceSource(field: FormField) {
  return field.type === "select" && "data" in field.options && typeof field.options.data === "object"
    ? (field.options as Extract<typeof field.options, { having: unknown }>)
    : undefined;
}
