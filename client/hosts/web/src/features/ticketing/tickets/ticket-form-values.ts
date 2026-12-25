import { countCharacters } from "@taskmigo/foundation/text";
import type { z } from "zod";
import { enumOption, type EnumOption, type LocalizedLabels } from "@taskmigo/protocol";
import { isInstant, latestInstant, sameEntry } from "#/features/account/time-zone/local-date-time.ts";
import type { templateField, Ticket } from "#/features/ticketing/model.ts";

export type TemplateField = z.infer<typeof templateField>;
type FieldValue = string | number | boolean | string[] | null;
type ResolveLabel = (labels: LocalizedLabels) => string;

/** What a Ticket form holds: the text of each control, or the chosen option keys where a field allows several. */
export interface TicketValues {
  title: string;
  status: string;
  fields: Readonly<Record<string, string | readonly string[]>>;
}

function fieldInputValue(value: unknown): string {
  if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") {
    return "";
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

/** What the controls of these fields show for the stored values, or while nothing is entered. */
export function initialFieldValues(fields: TemplateField[], stored?: Record<string, unknown>): TicketValues["fields"] {
  return Object.fromEntries(
    fields.map((field) => {
      const value = stored?.[field.key];
      if (!allowsMultiple(field)) {
        return [field.key, fieldInputValue(value)];
      }
      const selected = new Set(selectedKeys(value));

      return [field.key, enumOptions(field).flatMap(({ key }) => (selected.has(key) ? [key] : []))];
    }),
  );
}

/** Shows a stored option key with the label its own Template version gives it. */
export function optionText(field: TemplateField, key: string, resolve: ResolveLabel): string {
  const option = enumOptions(field).find((candidate) => candidate.key === key);

  return option ? resolve(option.labels) : key;
}

/** The first and last instant that a DATETIME field accepts. */
export function dateTimeLimits(field: TemplateField) {
  const [minimum, maximum] = ["minimum", "maximum"].map((name) => {
    const limit = field.constraints?.[name];

    return typeof limit === "string" ? limit : undefined;
  });

  return { minimum, maximum };
}

export function hasDateTime(fields: readonly Pick<TemplateField, "dataType">[]): boolean {
  return fields.some(({ dataType }) => dataType === "DATETIME");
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
      // The control itself says what is missing.
      if (!isInstant(raw)) {
        throw new TypeError(label + " is not a complete date and time.");
      }

      const { minimum, maximum } = dateTimeLimits(field);
      const last = Date.parse(maximum ?? latestInstant);
      if ((minimum && Date.parse(raw) < Date.parse(minimum)) || Date.parse(raw) > last) {
        throw new RangeError(label + " is outside its limits.");
      }

      return raw;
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

function readCommon({ title, status }: TicketValues) {
  if (!title.trim()) {
    throw new Error("Title is required.");
  }
  if (!status.trim()) {
    throw new Error("Status is required.");
  }

  return { title, status };
}

/** The selected keys in the order of the declared options, so the same selection always reads the same. */
function readSelection(entered: readonly string[], field: TemplateField, label: string): string[] {
  const submitted = new Set(entered);
  const declared = new Set(enumOptions(field).map(({ key }) => key));
  if ([...submitted].some((key) => !declared.has(key))) {
    throw new Error(label + " must be a declared option.");
  }

  return enumOptions(field).flatMap(({ key }) => (submitted.has(key) ? [key] : []));
}

function readFields(
  entered: TicketValues["fields"],
  fields: TemplateField[],
  resolve: ResolveLabel,
  original?: Ticket,
): Record<string, FieldValue> {
  return Object.fromEntries(
    fields.flatMap<[string, FieldValue]>((field) => {
      const label = resolve(field.labels);
      const raw = entered[field.key];
      // A value that was never shown must not read as a deliberate clear.
      if (raw === undefined) {
        throw new TypeError("Missing form control for " + label + ".");
      }
      const values = original?.customFields;
      const previous = values && Object.hasOwn(values, field.key) ? values[field.key] : undefined;
      if (typeof raw !== "string") {
        const selection = readSelection(raw, field, label);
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
      const stored = fieldInputValue(previous);
      // An instant that means the same is never sent, because the stored one can be more precise.
      if (original && (raw === stored || (field.dataType === "DATETIME" && sameEntry(raw, stored)))) {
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

export function readTicketCreation(values: TicketValues, fields: TemplateField[], resolve: ResolveLabel) {
  return { ...readCommon(values), customFields: readFields(values.fields, fields, resolve) };
}

export function readTicketPatch(
  values: TicketValues,
  fields: TemplateField[],
  original: Ticket,
  resolve: ResolveLabel,
) {
  const { title, status } = readCommon(values);
  const customFields = readFields(values.fields, fields, resolve, original);

  return {
    ...(title === original.title ? {} : { title }),
    ...(status === original.status ? {} : { status }),
    ...(Object.keys(customFields).length > 0 ? { customFields } : {}),
  };
}

/** Why the values cannot be sent, for the validator of a form. */
export function readingProblem(read: () => unknown): string | undefined {
  try {
    read();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }

  return undefined;
}
