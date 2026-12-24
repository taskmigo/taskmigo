import { z } from "zod";
import type { Access } from "#/features/identity/AccessField.tsx";
import { checkReferences } from "./definition.ts";
import { referencesOf } from "./references.ts";

const name = z.string().regex(/^\w+$/);

export const formField = z.discriminatedUnion("type", [
  z.strictObject({
    name,
    type: z.enum(["text", "email"]),
    label: z.string(),
    required: z.boolean().default(false),
  }),
  /** Chooses Groups and Roles. */
  z.strictObject({ name, type: z.literal("access") }),
]);

export const formSection = z.strictObject({ title: z.string(), fields: z.array(formField).min(1) });

export type FormField = z.output<typeof formField>;
export type FormValues = Record<string, string | Access>;

const noAccess: Access = { groups: [], roles: [] };

export function initialValues(fields: readonly FormField[]): FormValues {
  return Object.fromEntries(fields.map((field) => [field.name, field.type === "access" ? noAccess : ""]));
}

/** Required fields have a value once trimmed. The server stays authoritative for everything else. */
export function isComplete(fields: readonly FormField[], values: FormValues) {
  return fields.every((field) => {
    const value = values[field.name];

    return field.type === "access" || !field.required || (typeof value === "string" && value.trim() !== "");
  });
}

/** What `$form` refers to: trimmed texts, and the ids of the chosen Groups and Roles. */
export function submittedValues(values: FormValues) {
  return Object.fromEntries(
    Object.entries(values).map(([key, value]) => [
      key,
      typeof value === "string"
        ? value.trim()
        : { groups: value.groups.map(({ id }) => id), roles: value.roles.map(({ id }) => id) },
    ]),
  );
}

/** Refuses an input that asks for a value that the form does not have. */
export function checkFormReferences(input: unknown, fields: readonly FormField[]) {
  checkReferences(input, ["form"]);

  const available = new Set(
    fields.flatMap(({ name: field, type }) =>
      type === "access" ? [`$form.${field}.groups`, `$form.${field}.roles`] : [`$form.${field}`],
    ),
  );

  for (const text of referencesOf(input)) {
    if (!available.has(text)) {
      throw new TypeError(`The form has no value for ${text}`);
    }
  }
}
