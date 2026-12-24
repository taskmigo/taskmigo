import { countCharacters } from "@taskmigo/foundation/text";
import { enumOption, fieldDataType, type EnumOption } from "@taskmigo/protocol";
import { z } from "zod";
import { displayText, localizedText } from "./display-text.ts";

/** Describes one value that a record has besides its fixed fields, such as a custom field of a team. */
export const valueDefinition = z.object({
  key: z.string(),
  labels: localizedText,
  dataType: fieldDataType,
  required: z.boolean(),
  constraints: z.record(z.string(), z.unknown()).optional(),
});

export type ValueDefinition = z.output<typeof valueDefinition>;

export const valueDefinitions = z.array(valueDefinition);

/** What the user entered for each definition. A list holds the chosen keys. */
export type DynamicValues = Readonly<Record<string, string | readonly string[]>>;

type Stored = Readonly<Record<string, unknown>>;
type Submitted = string | number | boolean | readonly string[] | null;

export type InvalidReason = "required" | "number" | "boolean" | "dateTime" | "option" | "minLength" | "maxLength";

/** An entered value that cannot be sent. The form explains the reason in the language of the user. */
export class InvalidValueError extends Error {
  readonly reason: InvalidReason;
  readonly label: string;
  readonly limit: number;

  constructor(reason: InvalidReason, label: string, limit = 0) {
    super(`${label}: ${reason}`);
    this.reason = reason;
    this.label = label;
    this.limit = limit;
  }
}

/** The text that an input shows for a stored value. An instant is shown in the time zone of the user. */
export function inputText({ dataType, key }: ValueDefinition, value: unknown): string {
  if (typeof value !== "string" && typeof value !== "number" && typeof value !== "boolean") {
    return "";
  }
  if (dataType === "DATETIME" && typeof value === "string") {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) {
      throw new TypeError(`Invalid stored date and time for ${key}`);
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

export function optionsOf({ constraints }: ValueDefinition): EnumOption[] {
  const options = constraints?.["options"];

  return Array.isArray(options) ? options.filter((option) => enumOption.safeParse(option).success) : [];
}

export function allowsMultiple({ dataType, constraints }: ValueDefinition) {
  return dataType === "ENUM" && constraints?.["multiple"] === true;
}

/** The chosen keys of a stored value, whether it holds one or several. */
export function selectedKeys(value: unknown): string[] {
  return (Array.isArray(value) ? value : [value]).filter((key): key is string => typeof key === "string");
}

/** Shows a stored key with the label that its own definition gives it. */
export function optionText(definition: ValueDefinition, key: string, locale: string) {
  const option = optionsOf(definition).find((candidate) => candidate.key === key);

  return option ? (displayText(option.labels, locale) ?? key) : key;
}

/** What the inputs show at first. */
export function initialDynamicValues(definitions: readonly ValueDefinition[], stored: Stored = {}): DynamicValues {
  return Object.fromEntries(
    definitions.map((definition) => [
      definition.key,
      allowsMultiple(definition) ? selectedKeys(stored[definition.key]) : inputText(definition, stored[definition.key]),
    ]),
  );
}

function parseText(definition: ValueDefinition, label: string, text: string): string | number | boolean {
  switch (definition.dataType) {
    case "NUMBER": {
      const value = Number(text);
      if (!Number.isFinite(value)) {
        throw new InvalidValueError("number", label);
      }

      return value;
    }
    case "BOOLEAN": {
      if (text !== "true" && text !== "false") {
        throw new InvalidValueError("boolean", label);
      }

      return text === "true";
    }
    case "DATETIME": {
      const value = new Date(text);
      if (!Number.isFinite(value.getTime())) {
        throw new InvalidValueError("dateTime", label);
      }

      return value.toISOString();
    }
    case "ENUM": {
      if (!optionsOf(definition).some(({ key }) => key === text)) {
        throw new InvalidValueError("option", label);
      }

      return text;
    }
    case "STRING": {
      const { minLength, maxLength } = definition.constraints ?? {};
      const length = countCharacters(text);
      if (typeof minLength === "number" && length < minLength) {
        throw new InvalidValueError("minLength", label, minLength);
      }
      if (typeof maxLength === "number" && length > maxLength) {
        throw new InvalidValueError("maxLength", label, maxLength);
      }

      return text;
    }
    case "DATE":
    case "UUID": {
      return text;
    }
  }
}

/** The chosen keys in the order of the declared options, so the same choice always reads the same. */
function selection(definition: ValueDefinition, label: string, chosen: ReadonlySet<string>) {
  const known = optionsOf(definition).flatMap(({ key }) => (chosen.has(key) ? [key] : []));
  if (known.length < chosen.size) {
    throw new InvalidValueError("option", label);
  }

  return known;
}

function isSameSelection(chosen: readonly string[], previous: ReadonlySet<string>) {
  return chosen.length === previous.size && chosen.every((key) => previous.has(key));
}

function isAbsent(value: unknown) {
  return value === undefined || value === null;
}

/**
 * The typed values to send. With `stored`, an unchanged value is left out and a cleared one is null, because the server
 * keeps what is omitted.
 */
export function submittedDynamicValues(
  definitions: readonly ValueDefinition[],
  values: DynamicValues,
  locale: string,
  stored?: Stored,
): Record<string, Submitted> {
  return Object.fromEntries(
    definitions.flatMap<[string, Submitted]>((definition) => {
      const { key, labels, required, dataType } = definition;
      const label = displayText(labels, locale) ?? key;
      const entered = values[key] ?? (allowsMultiple(definition) ? [] : "");
      const previous = stored?.[key];
      // A form only holds what it showed. Nothing else is cleared.
      if (stored && !Object.hasOwn(values, key)) {
        return [];
      }
      const chosen = typeof entered === "string" ? undefined : selection(definition, label, new Set(entered));

      // Compare what was shown before conversion, so that an unchanged instant is never rounded or reinterpreted.
      const unchanged = chosen
        ? isSameSelection(chosen, new Set(selectedKeys(previous)))
        : entered === inputText(definition, previous);

      if (stored && unchanged) {
        return [];
      }
      const blank = typeof entered === "string" && !entered.trim();
      if (required && (entered.length === 0 || (dataType === "STRING" && blank))) {
        throw new InvalidValueError("required", label);
      }
      if (entered.length === 0) {
        // oxlint-disable-next-line unicorn/no-null -- null clears a stored value
        return stored && !isAbsent(previous) ? [[key, null]] : [];
      }
      const value = chosen ?? parseText(definition, label, String(entered));

      return stored && value === previous ? [] : [[key, value]];
    }),
  );
}
