import { countCharacters } from "@taskmigo/foundation/text";
import type { z } from "zod";
import type { templateField, Ticket } from "#/features/ticketing/model.ts";

export type TemplateField = z.infer<typeof templateField>;
type FieldValue = string | number | boolean | null;

export function fieldInputValue(field: TemplateField, value: unknown): string {
  if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") {
    return "";
  }
  if (field.dataType === "DATETIME" && typeof value === "string") {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) {
      throw new TypeError("Invalid stored date and time for " + field.label + ".");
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

export function enumOptions(field: TemplateField): string[] {
  const options = field.constraints?.["options"];

  return Array.isArray(options) ? options.filter((value): value is string => typeof value === "string") : [];
}

function parseFieldValue(field: TemplateField, raw: string): Exclude<FieldValue, null> {
  switch (field.dataType) {
    case "NUMBER": {
      const value = Number(raw);
      if (!Number.isFinite(value)) {
        throw new TypeError(field.label + " must be a number.");
      }

      return value;
    }
    case "BOOLEAN": {
      if (raw !== "true" && raw !== "false") {
        throw new Error(field.label + " must be Yes or No.");
      }

      return raw === "true";
    }
    case "DATETIME": {
      const value = new Date(raw);
      if (!Number.isFinite(value.getTime())) {
        throw new TypeError(field.label + " must be a valid date and time.");
      }

      return value.toISOString();
    }
    case "ENUM": {
      if (!enumOptions(field).includes(raw)) {
        throw new Error(field.label + " must be a declared option.");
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

function readFields(form: FormData, fields: TemplateField[], original?: Ticket): Record<string, FieldValue> {
  return Object.fromEntries(
    fields.flatMap<[string, FieldValue]>((field) => {
      const raw = form.get("field:" + field.key);
      if (typeof raw !== "string") {
        throw new TypeError("Missing form control for " + field.label + ".");
      }
      const stored = original?.customFields;
      const previous = stored && Object.hasOwn(stored, field.key) ? stored[field.key] : undefined;
      // Compare the displayed value before conversion so an unchanged instant is never rounded or reinterpreted.
      if (original && raw === fieldInputValue(field, previous)) {
        return [];
      }
      if (raw === "") {
        if (field.required) {
          throw new Error(field.label + " is required.");
        }

        // The server's PATCH contract distinguishes null (clear) from an omitted key (retain).
        // oxlint-disable-next-line unicorn/no-null
        return original && previous !== undefined && previous !== null ? [[field.key, null]] : [];
      }
      if (field.required && field.dataType === "STRING" && !raw.trim()) {
        throw new Error(field.label + " is required.");
      }
      if (field.dataType === "STRING") {
        const minimum = field.constraints?.["minLength"];
        const maximum = field.constraints?.["maxLength"];
        const length = countCharacters(raw);
        if (typeof minimum === "number" && length < minimum) {
          throw new Error(field.label + " must contain at least " + minimum + " characters.");
        }
        if (typeof maximum === "number" && length > maximum) {
          throw new Error(field.label + " must contain at most " + maximum + " characters.");
        }
      }
      const value = parseFieldValue(field, raw);

      return original && value === previous ? [] : [[field.key, value]];
    }),
  );
}

export function readTicketCreation(form: FormData, fields: TemplateField[]) {
  return { ...readCommon(form), customFields: readFields(form, fields) };
}

export function readTicketPatch(form: FormData, fields: TemplateField[], original: Ticket) {
  const { title, status } = readCommon(form);
  const customFields = readFields(form, fields, original);

  return {
    ...(title === original.title ? {} : { title }),
    ...(status === original.status ? {} : { status }),
    ...(Object.keys(customFields).length > 0 ? { customFields } : {}),
  };
}
