import { isAppearanceColor } from "@taskmigo/ui/AppearanceColor";
import type { LocalizedLabels } from "@taskmigo/protocol";
import { z } from "zod";
import { labelPatch, validLabel } from "./components/localized/translations-model.ts";
import type { Choice, InheritedChoice } from "./components/RelationList.tsx";
import type { SchemaDraft } from "./components/schema/schema-draft.ts";
import { serializeField } from "./components/schema/schema-draft.ts";
import { resolveAppearance, type AppearanceIcon } from "./components/AppearanceBadge.tsx";
import { isMet } from "./conditions.ts";
import { checkReferences } from "./definition.ts";
import { localizedText } from "./display-text.ts";
import {
  initialDynamicValues,
  submittedDynamicValues,
  valueDefinitions,
  type DynamicValues,
  type ValueDefinition,
} from "./dynamic-values.ts";
import { choiceSource, type FieldOf, type FormField } from "./form-fields.ts";
import type { AppRecord } from "./operations.ts";
import { isEmpty, readPath, referencesOf, resolveReferences } from "./references.ts";

type Relations = Readonly<Record<string, readonly Choice[]>>;

/** A color may be unfinished while the user types it. */
export interface AppearanceValue {
  color: string;
  icon: AppearanceIcon;
}

/** What each type of field holds while the user edits it. */
interface ValueOf {
  text: string;
  relations: Relations;
  localized: LocalizedLabels;
  dynamic: DynamicValues;
  schema: SchemaDraft;
  appearance: AppearanceValue;
}

export type FormValue = ValueOf[keyof ValueOf];
export type FormValues = Record<string, FormValue>;

export const textOf = (value: FormValue | undefined) => (typeof value === "string" ? value : "");
export const relationsOf = (value: FormValue | undefined) => (typeof value === "object" ? value : {}) as Relations;

export const labelsOf = (value: FormValue | undefined) =>
  (typeof value === "object" ? value : { en: "" }) as LocalizedLabels;

export const dynamicOf = (value: FormValue | undefined) => (typeof value === "object" ? value : {}) as DynamicValues;

export const schemaOf = (value: FormValue | undefined) =>
  (typeof value === "object" ? value : { fields: [], valid: true }) as SchemaDraft;

export const appearanceOf = (value: FormValue | undefined) =>
  (typeof value === "object" ? value : resolveAppearance()) as AppearanceValue;

/** What a form knows besides the values that the user enters. */
export interface FormSource {
  /** The record that the form edits. Without one, the form creates something. */
  record?: AppRecord | undefined;
  /** The records that each select field can choose from. */
  choices?: ReadonlyMap<string, readonly AppRecord[]> | undefined;
  locale: string;
}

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

/** The records that a field offers: those that meet all of its conditions. */
export function offeredRecords(field: FormField, records: readonly AppRecord[]) {
  const having = choiceSource(field)?.having ?? [];

  return records.filter((record) => having.every((rule) => isMet(rule, record)));
}

/** What `$choice` refers to: the record that each select field has chosen. */
export function chosenRecords(fields: readonly FormField[], values: FormValues, { choices: known }: FormSource) {
  return Object.fromEntries(
    fields.flatMap(({ name }) => {
      const record = known?.get(name)?.find(({ id }) => id === values[name]);

      return record ? [[name, record]] : [];
    }),
  );
}

export function definitionsOf(
  { definitions }: FieldOf<"dynamic">,
  fields: readonly FormField[],
  values: FormValues,
  source: FormSource,
): ValueDefinition[] {
  const scope = { record: source.record, choice: chosenRecords(fields, values, source) };

  return valueDefinitions.parse(readPath(scope, definitions.slice(1)) ?? []);
}

function storedValue(field: Exclude<FormField, FieldOf<"relations" | "appearance" | "value">>, record: AppRecord) {
  return readPath(record, field.value ?? field.name);
}

function storedDynamic(field: FieldOf<"dynamic">, record: AppRecord) {
  return z.record(z.string(), z.unknown()).parse(storedValue(field, record) ?? {});
}

function listOf(field: FieldOf<"text" | "email">, record: AppRecord): unknown[] {
  const value = storedValue(field, record);

  return Array.isArray(value) ? value : [];
}

function initialValue(field: FormField, fields: readonly FormField[], source: FormSource): FormValue {
  const { record = {} } = source;
  switch (field.type) {
    case "relations": {
      return Object.fromEntries(field.relations.map((item) => [item.name, readChoices(record, item.assigned)]));
    }
    case "localized": {
      return localizedText.catch({ en: "" }).parse(storedValue(field, record));
    }
    case "dynamic": {
      return source.record
        ? initialDynamicValues(definitionsOf(field, fields, {}, source), storedDynamic(field, record))
        : {};
    }
    case "schema": {
      return { fields: [], valid: true };
    }
    case "appearance": {
      return resolveAppearance(record);
    }
    case "value": {
      return "";
    }
    case "select":
    case "text":
    case "email": {
      const value = "list" in field && field.list ? listOf(field, record)[0] : storedValue(field, record);

      return isEmpty(value) ? "" : String(value);
    }
  }
}

/** What the form shows at first: the values of the record, or nothing for a new one. */
export function initialValues(fields: readonly FormField[], source: FormSource): FormValues {
  return Object.fromEntries(fields.map((field) => [field.name, initialValue(field, fields, source)]));
}

function isFieldComplete(field: FormField, value: FormValue | undefined, original: FormValue | undefined) {
  switch (field.type) {
    case "localized": {
      return validLabel(labelsOf(value).en);
    }
    case "schema": {
      return schemaOf(value).valid;
    }
    case "appearance": {
      return isAppearanceColor(appearanceOf(value).color);
    }
    case "relations":
    case "dynamic":
    case "value": {
      return true;
    }
    case "select":
    case "text":
    case "email": {
      const text = textOf(value).trim();
      if (text === "") {
        return !field.required || original === "";
      }

      return !("pattern" in field) || field.pattern === undefined || new RegExp(`^(?:${field.pattern})$`).test(text);
    }
  }
}

/**
 * Required fields have a value once trimmed. A record that never had one can still be saved, so that an old record does
 * not block an unrelated change. The server stays authoritative for everything else.
 */
export function isComplete(fields: readonly FormField[], values: FormValues, original?: FormValues) {
  return fields.every((field) => isFieldComplete(field, values[field.name], original?.[field.name]));
}

/** The ids of the chosen records. Those of the record come first, so that undoing a removal changes nothing. */
function relationIds(current: readonly Choice[], original: readonly Choice[]) {
  const chosen = new Set(current.map(({ id }) => id));
  const kept = original.map(({ id }) => id).filter((id) => chosen.has(id));

  return [...new Set([...kept, ...chosen])];
}

/**
 * What `$form` refers to: trimmed texts, lists of texts, and the ids of the chosen records. With `changes`, a value with
 * parts, such as a text in several languages, only has the parts that changed.
 */
export function submittedValues(
  fields: readonly FormField[],
  values: FormValues,
  source: FormSource,
  changes = false,
): Record<string, unknown> {
  const { record = {} } = source;

  return Object.fromEntries(
    fields.map((field) => {
      const value = values[field.name];
      switch (field.type) {
        case "relations": {
          const now = relationsOf(value);

          return [
            field.name,
            Object.fromEntries(
              field.relations.map((item) => [
                item.name,
                relationIds(now[item.name] ?? [], readChoices(record, item.assigned)),
              ]),
            ),
          ];
        }
        case "localized": {
          const stored = labelsOf(initialValue(field, fields, source));

          return [field.name, changes ? labelPatch(stored, labelsOf(value)) : labelsOf(value)];
        }
        case "dynamic": {
          const definitions = definitionsOf(field, fields, values, source);
          const stored = changes ? storedDynamic(field, record) : undefined;

          return [field.name, submittedDynamicValues(definitions, dynamicOf(value), source.locale, stored)];
        }
        case "schema": {
          return [field.name, schemaOf(value).fields.map((item) => serializeField(item))];
        }
        case "appearance": {
          return [field.name, { ...appearanceOf(value) }];
        }
        case "value": {
          return [field.name, undefined];
        }
        case "select":
        case "text":
        case "email": {
          const text = textOf(value).trim();
          const rest = "list" in field && field.list ? listOf(field, record).slice(1) : undefined;

          return [field.name, rest ? [...(text ? [text] : []), ...rest] : text];
        }
      }
    }),
  );
}

/** Whether two values that come from a page file or from JSON are the same. */
function isSame(left: unknown, right: unknown) {
  return JSON.stringify(left) === JSON.stringify(right);
}

type Input = Readonly<Record<string, unknown>>;

function isInput(value: unknown): value is Input {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The parts of an input that differ from the original. A part without a value of the form is always there. */
function changedInput(input: Input, scope: Input, original: Input): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(input).flatMap(([key, value]): [string, unknown][] => {
      if (referencesOf(value).length === 0) {
        return [[key, resolveReferences(value, {}, true)]];
      }
      if (isInput(value)) {
        const inner = changedInput(value, scope, original);

        return Object.keys(inner).length === 0 ? [] : [[key, inner]];
      }
      const next = resolveReferences(value, scope, true);

      return isSame(next, resolveReferences(value, original, true)) ? [] : [[key, next]];
    }),
  );
}

/**
 * The input of the operation. With `original`, a value of the form that the user did not change is left out, and one
 * that the user cleared is sent empty. Otherwise an empty value is left out, unless the operation needs it.
 */
export function submittedInput(
  input: Input,
  scope: Input,
  { original, needed = new Set() }: { original?: Input; needed?: ReadonlySet<string> } = {},
): Record<string, unknown> {
  if (original) {
    return changedInput(input, scope, original);
  }

  return Object.fromEntries(
    Object.entries(input).flatMap(([key, value]) => {
      const next = resolveReferences(value, scope);

      return isEmpty(next) && !needed.has(key) ? [] : [[key, next]];
    }),
  );
}

/** Refuses an input that asks for a value that the form does not have. */
export function checkFormReferences(input: unknown, fields: readonly FormField[]) {
  checkReferences(input, ["form", "choice"]);

  const available = new Set(
    fields.flatMap((field) => {
      switch (field.type) {
        case "relations": {
          return field.relations.map((item) => `$form.${field.name}.${item.name}`);
        }
        case "appearance": {
          return [`$form.${field.name}.color`, `$form.${field.name}.icon`];
        }
        case "value": {
          return [];
        }
        case "text":
        case "email":
        case "select":
        case "localized":
        case "dynamic":
        case "schema": {
          return [`$form.${field.name}`];
        }
      }
    }),
  );

  const selects = new Set(fields.filter((field) => choiceSource(field)).map(({ name }) => name));

  for (const text of referencesOf(input)) {
    if (!available.has(text) && !(text.startsWith("$choice.") && selects.has(text.split(".")[1] ?? ""))) {
      throw new TypeError(`The form has no value for ${text}`);
    }
  }
}
