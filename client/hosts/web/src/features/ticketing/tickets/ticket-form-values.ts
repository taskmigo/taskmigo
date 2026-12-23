import { countCharacters } from "@taskmigo/foundation/text";
import type { z } from "zod";
import { enumOption, type EnumOption, type LocalizedLabels } from "@taskmigo/protocol";
import type { templateField, Ticket } from "#/features/ticketing/model.ts";

export type TemplateField = z.infer<typeof templateField>;
type FieldValue = string | number | boolean | string[] | null;
type ResolveLabel = (labels: LocalizedLabels) => string;

export function fieldInputValue(field: TemplateField, value: unknown): string {
  if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") {
    return "";
  }
  if (field.dataType === "DATETIME" && typeof value === "string") {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) {
      throw new TypeError("Invalid stored date and time for " + field.key + ".");
    }

    return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
      .toISOString()
      .slice(0, -1)
      .replace(/(\.\d*?[1-9])0+$/, "$1")
      .replace(/\.0+$/, "")
      .replace(/:00$/, "");
  }

  return String(value);
}

export function enumOptions(field: TemplateField): EnumOption[] {
  const options = field.constraints?.["options"];

  return Array.isArray(options) ? options.filter((option) => enumOption.safeParse(option).success) : [];
}

export function allowsMultiple(field: TemplateField): boolean {
  return field.dataType === "ENUM" && field.constraints?.["multiple"] === true;
}

/** The option keys a Ticket holds for an ENUM field, whichever selection mode its Template version uses. */
export function selectedKeys(value: unknown): string[] {
  return (Array.isArray(value) ? value : [value]).filter((key): key is string => typeof key === "string");
}

/** Shows a stored option key with the label its own Template version gives it. */
export function optionText(field: TemplateField, key: string, resolve: ResolveLabel): string {
  const option = enumOptions(field).find((candidate) => candidate.key === key);

  return option ? resolve(option.labels) : key;
}

function parseFieldValue(field: TemplateField, label: string, raw: string): Exclude<FieldValue, null | string[]> {
  switch (field.dataType) {
    case "NUMBER": {
      const value = Number(raw);
      if (!Number.isFinite(value)) {
        throw new TypeError(label + " must be a number.");
      }

      return value;
    }
    case "BOOLEAN": {
      if (raw !== "true" && raw !== "false") {
        throw new Error(label + " must be Yes or No.");
      }

      return raw === "true";
    }
    case "DATETIME": {
      const value = new Date(raw);
      if (!Number.isFinite(value.getTime())) {
        throw new TypeError(label + " must be a valid date and time.");
      }

      return value.toISOString();
    }
    case "ENUM": {
      if (!enumOptions(field).some(({ key }) => key === raw)) {
        throw new Error(label + " must be a declared option.");
      }

      return raw;
    }
    case "DATE":
    case "STRING":
    case "UUID": {
      return raw;
    }
  }
}

function readCommon(form: FormData) {
  const title = form.get("title");
  const status = form.get("status");
  if (typeof title !== "string" || !title.trim()) {
    throw new Error("Title is required.");
  }
  if (typeof status !== "string" || !status.trim()) {
    throw new Error("Status is required.");
  }

  return { title, status };
}

/** The selected keys in the order of the declared options, so the same selection always reads the same. */
function readSelection(form: FormData, field: TemplateField, label: string): string[] {
  const submitted = new Set(form.getAll("field:" + field.key).filter((key) => key !== ""));
  const declared = new Set<FormDataEntryValue>(enumOptions(field).map(({ key }) => key));
  if ([...submitted].some((key) => !declared.has(key))) {
    throw new Error(label + " must be a declared option.");
  }

  return enumOptions(field).flatMap(({ key }) => (submitted.has(key) ? [key] : []));
}

function readFields(
  form: FormData,
  fields: TemplateField[],
  resolve: ResolveLabel,
  original?: Ticket,
): Record<string, FieldValue> {
  return Object.fromEntries(
    fields.flatMap<[string, FieldValue]>((field) => {
      const label = resolve(field.labels);
      const raw = form.get("field:" + field.key);
      if (typeof raw !== "string") {
        throw new TypeError("Missing form control for " + label + ".");
      }
      const values = original?.customFields;
      const previous = values && Object.hasOwn(values, field.key) ? values[field.key] : undefined;
      if (allowsMultiple(field)) {
        const selection = readSelection(form, field, label);
        const stored = new Set(selectedKeys(previous));
        if (original && selection.length === stored.size && selection.every((key) => stored.has(key))) {
          return [];
        }
        if (selection.length > 0) {
          return [[field.key, selection]];
        }
        if (field.required) {
          throw new Error(label + " is required.");
        }

        // oxlint-disable-next-line unicorn/no-null -- null clears the stored selection
        return original ? [[field.key, null]] : [];
      }
      // Compare the displayed value before conversion so an unchanged instant is never rounded or reinterpreted.
      if (original && raw === fieldInputValue(field, previous)) {
        return [];
      }
      if (raw === "") {
        if (field.required) {
          throw new Error(label + " is required.");
        }

        // The server's PATCH contract distinguishes null (clear) from an omitted key (retain).
        // oxlint-disable-next-line unicorn/no-null
        return original && previous !== undefined && previous !== null ? [[field.key, null]] : [];
      }
      if (field.required && field.dataType === "STRING" && !raw.trim()) {
        throw new Error(label + " is required.");
      }
      if (field.dataType === "STRING") {
        const minimum = field.constraints?.["minLength"];
        const maximum = field.constraints?.["maxLength"];
        const length = countCharacters(raw);
        if (typeof minimum === "number" && length < minimum) {
          throw new Error(label + " must contain at least " + minimum + " characters.");
        }
        if (typeof maximum === "number" && length > maximum) {
          throw new Error(label + " must contain at most " + maximum + " characters.");
        }
      }
      const value = parseFieldValue(field, label, raw);

      return original && value === previous ? [] : [[field.key, value]];
    }),
  );
}

export function readTicketCreation(form: FormData, fields: TemplateField[], resolve: ResolveLabel) {
  return { ...readCommon(form), customFields: readFields(form, fields, resolve) };
}

export function readTicketPatch(form: FormData, fields: TemplateField[], original: Ticket, resolve: ResolveLabel) {
  const { title, status } = readCommon(form);
  const customFields = readFields(form, fields, resolve, original);

  return {
    ...(title === original.title ? {} : { title }),
    ...(status === original.status ? {} : { status }),
    ...(Object.keys(customFields).length > 0 ? { customFields } : {}),
  };
}
