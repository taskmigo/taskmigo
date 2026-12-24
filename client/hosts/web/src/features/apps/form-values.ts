import { z } from "zod";
import type { Choice, InheritedChoice } from "./components/RelationList.tsx";
import { iconName } from "./icons.ts";
import type { AppRecord } from "./operations.ts";
import { isEmpty, readPath, referencesOf, resolveReferences } from "./references.ts";
import { checkReferences } from "./definition.ts";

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

export const formField = z.discriminatedUnion("type", [
  z.strictObject({
    name,
    type: z.enum(["text", "email"]),
    label: z.string(),
    /** Where the record of the page has the value. */
    value: z.string().optional(),
    /** The value is a list. The field edits its first item, and the others stay. */
    list: z.literal("first").optional(),
    required: z.boolean().default(false),
    readOnly: z.boolean().default(false),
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
  title: z.string(),
  description: z.string().optional(),
  fields: z.array(formField).min(1),
});

export type FormField = z.output<typeof formField>;
type Relations = Readonly<Record<string, readonly Choice[]>>;
export type FormValue = string | Relations;
export type FormValues = Record<string, FormValue>;

const choices = z.array(z.object({ id: z.string(), code: z.string(), displayName: z.string() }));

const inheritedChoices = z.array(
  z.object({
    ...choices.element.shape,
    via: z.array(z.object({ kind: z.string(), id: z.string(), displayName: z.string() })),
  }),
);

/** The connected records at a path of a record. */
export function readChoices(record: AppRecord, path: string | undefined): Choice[] {
  return path === undefined ? [] : choices.parse(readPath(record, path) ?? []);
}

export function readInherited(record: AppRecord, path: string | undefined): InheritedChoice[] {
  return path === undefined ? [] : inheritedChoices.parse(readPath(record, path) ?? []);
}

function listOf(field: FormField, record: AppRecord): unknown[] {
  const value = field.type === "relations" ? undefined : readPath(record, field.value ?? field.name);

  return Array.isArray(value) ? value : [];
}

/** What the form shows at first: the values of the record, or nothing for a new one. */
export function initialValues(fields: readonly FormField[], record: AppRecord = {}): FormValues {
  return Object.fromEntries(
    fields.map((field) => {
      if (field.type === "relations") {
        return [
          field.name,
          Object.fromEntries(field.relations.map((item) => [item.name, readChoices(record, item.assigned)])),
        ];
      }
      const value = field.list ? listOf(field, record)[0] : readPath(record, field.value ?? field.name);

      return [field.name, isEmpty(value) ? "" : String(value)];
    }),
  );
}

/**
 * Required fields have a value once trimmed. A record that never had one can still be saved, so that an old record does
 * not block an unrelated change. The server stays authoritative for everything else.
 */
export function isComplete(fields: readonly FormField[], values: FormValues, original?: FormValues) {
  return fields.every((field) => {
    if (field.type === "relations" || !field.required || (original && original[field.name] === "")) {
      return true;
    }
    const value = values[field.name];

    return typeof value === "string" && value.trim() !== "";
  });
}

/** The ids of the chosen records. Those of the record come first, so that undoing a removal changes nothing. */
function relationIds(current: readonly Choice[], original: readonly Choice[]) {
  const chosen = new Set(current.map(({ id }) => id));
  const kept = original.map(({ id }) => id).filter((id) => chosen.has(id));

  return [...new Set([...kept, ...chosen])];
}

/** What `$form` refers to: trimmed texts, lists of texts, and the ids of the chosen records. */
export function submittedValues(fields: readonly FormField[], values: FormValues, record: AppRecord = {}) {
  const original = initialValues(fields, record);

  return Object.fromEntries(
    fields.map((field) => {
      const value = values[field.name];
      if (field.type === "relations") {
        const now = typeof value === "object" ? value : {};
        const before = original[field.name];

        return [
          field.name,
          Object.fromEntries(
            field.relations.map((item) => [
              item.name,
              relationIds(now[item.name] ?? [], typeof before === "object" ? (before[item.name] ?? []) : []),
            ]),
          ),
        ];
      }
      const text = typeof value === "string" ? value.trim() : "";

      return [field.name, field.list ? [...(text ? [text] : []), ...listOf(field, record).slice(1)] : text];
    }),
  );
}

/** Whether two values that come from a page file or from JSON are the same. */
function isSame(left: unknown, right: unknown) {
  return JSON.stringify(left) === JSON.stringify(right);
}

/**
 * The input of the operation. With `original`, a value of the form that the user did not change is left out, and one
 * that the user cleared is sent empty.
 */
export function submittedInput(
  input: Readonly<Record<string, unknown>>,
  form: ReturnType<typeof submittedValues>,
  original?: ReturnType<typeof submittedValues>,
): Record<string, unknown> {
  if (!original) {
    return resolveReferences(input, { form }) as Record<string, unknown>;
  }

  return Object.fromEntries(
    Object.entries(input).flatMap(([key, value]) => {
      const next = resolveReferences(value, { form }, true);
      const fromForm = referencesOf(value).length > 0;

      return fromForm && isSame(next, resolveReferences(value, { form: original }, true)) ? [] : [[key, next]];
    }),
  );
}

/** Refuses an input that asks for a value that the form does not have. */
export function checkFormReferences(input: unknown, fields: readonly FormField[]) {
  checkReferences(input, ["form"]);

  const available = new Set(
    fields.flatMap((field) =>
      field.type === "relations"
        ? field.relations.map((item) => `$form.${field.name}.${item.name}`)
        : [`$form.${field.name}`],
    ),
  );

  for (const text of referencesOf(input)) {
    if (!available.has(text)) {
      throw new TypeError(`The form has no value for ${text}`);
    }
  }
}
