import { defaultLocale } from "@taskmigo/foundation/locale";
import {
  enumOption,
  fieldDataType,
  type EnumOption,
  type FieldDataType,
  type LocalizedLabels,
} from "@taskmigo/protocol";
import { z } from "zod";
import { localizedText } from "../../display-text.ts";
import { valueDefinition } from "../../dynamic-values.ts";
import { validLabel } from "../localized/translations-model.ts";

/** A field that can be added to a schema. Its key and data type never change. */
export const registeredField = z.object({
  id: z.string(),
  key: z.string(),
  labels: localizedText,
  dataType: fieldDataType,
  status: z.string(),
  /** Option keys that any version has published; they stay reserved for the same option. */
  publishedOptions: z.array(enumOption),
});

export type RegisteredField = z.output<typeof registeredField>;

/** One saved version of a schema: its fields, their labels and their rules. */
export const schemaVersion = z.object({
  id: z.string(),
  version: z.number().int().positive(),
  status: z.string(),
  activatedAt: z.string(),
  supersededAt: z.string().nullish(),
  fields: z.array(
    valueDefinition.extend({
      fieldId: z.string(),
      constraints: z
        .object({
          minLength: z.number().optional(),
          maxLength: z.number().optional(),
          minimum: z.union([z.number(), z.string()]).optional(),
          maximum: z.union([z.number(), z.string()]).optional(),
          options: z.array(enumOption).optional(),
          multiple: z.boolean().optional(),
        })
        .optional(),
    }),
  ),
});

export type SchemaVersion = z.output<typeof schemaVersion>;

/** What an operation takes for one field. */
export interface SchemaFieldInput {
  fieldId: string;
  labels: LocalizedLabels;
  required: boolean;
  constraints: {
    minLength?: number;
    maxLength?: number;
    minimum?: number | string;
    maximum?: number | string;
    options?: (EnumOption & { reuse?: true })[];
    multiple?: boolean;
  };
}

/** A schema while the user designs it. */
export interface SchemaDraft {
  fields: readonly DraftField[];
  /** Whether it can be saved with the fields that are registered now. */
  valid: boolean;
}

export type DraftOption = {
  /** Identifies the row while its key is still being typed. */
  id: string;
  key: string;
  labels: LocalizedLabels;
  /** The key belongs to an option that a version already published, so it cannot change. */
  published: boolean;
};

export type DraftField = {
  fieldId: string;
  key: string;
  dataType: FieldDataType;
  labels: LocalizedLabels;
  required: boolean;
  multiple: boolean;
  minimum: string;
  maximum: string;
  options: DraftOption[];
};

type SnapshotField = SchemaVersion["fields"][number];

function constraintText(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

export function publishedOption({ key, labels }: EnumOption): DraftOption {
  return { id: "published:" + key, key, labels, published: true };
}

let createdOptions = 0;

/** An empty option; its id only tells the rows of this page apart, because its key is still being typed. */
export function newOption(): DraftOption {
  createdOptions += 1;

  return { id: "new:" + String(createdOptions), key: "", labels: { en: "" }, published: false };
}

export function draftFromSnapshot(field: SnapshotField): DraftField {
  const constraints = field.constraints ?? {};

  return {
    fieldId: field.fieldId,
    key: field.key,
    dataType: field.dataType,
    labels: field.labels,
    required: field.required,
    multiple: constraints.multiple ?? false,
    minimum: constraintText(field.dataType === "STRING" ? constraints.minLength : constraints.minimum),
    maximum: constraintText(field.dataType === "STRING" ? constraints.maxLength : constraints.maximum),
    options: (constraints.options ?? []).map((option) => publishedOption(option)),
  };
}

export function draftFromRegistry(field: RegisteredField): DraftField {
  return {
    fieldId: field.id,
    key: field.key,
    dataType: field.dataType,
    labels: field.labels,
    required: false,
    multiple: false,
    minimum: "",
    maximum: "",
    options: [],
  };
}

function validBound(type: FieldDataType, value: string): boolean {
  if (!value) {
    return true;
  }
  if (type === "STRING") {
    return /^\d+$/.test(value) && Number(value) <= 2_147_483_647;
  }
  if (type === "NUMBER") {
    return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value) && Number.isFinite(Number(value));
  }
  if (type === "DATE") {
    return z.iso.date().safeParse(value).success;
  }
  if (type === "DATETIME") {
    return z.iso.datetime({ offset: true }).safeParse(value).success && Number.isFinite(Date.parse(value));
  }

  return false;
}

/** Why a draft field is invalid; the interface translates each reason. */
export type FieldErrorReason =
  | "label"
  | "translation"
  | "bounds"
  | "order"
  | "optionKey"
  | "optionLabel"
  | "optionsUnique"
  | "optionReserved";

export type OptionErrorReason = Extract<FieldErrorReason, `option${string}`>;

const maximumOptionKeyLength = 200;

/** Checks one option among its siblings and the keys its field has already published. */
export function optionError(
  option: DraftOption,
  options: readonly DraftOption[],
  published: readonly EnumOption[] = [],
): OptionErrorReason | undefined {
  if (!option.key.trim() || option.key.length > maximumOptionKeyLength) {
    return "optionKey";
  }
  if (options.some((other) => other.id !== option.id && other.key === option.key)) {
    return "optionsUnique";
  }
  if (!option.published && published.some(({ key }) => key === option.key)) {
    return "optionReserved";
  }

  return validLabel(option.labels.en) ? undefined : "optionLabel";
}

export function fieldError(field: DraftField, published: readonly EnumOption[] = []): FieldErrorReason | undefined {
  if (!validLabel(field.labels.en)) {
    return "label";
  }

  const translations = [field, ...field.options].flatMap(({ labels }) =>
    Object.entries(labels).filter(([language, text]) => language !== defaultLocale && text.trim()),
  );

  if (translations.some(([, text]) => !validLabel(text))) {
    return "translation";
  }
  if (!validBound(field.dataType, field.minimum) || !validBound(field.dataType, field.maximum)) {
    return "bounds";
  }
  if (field.minimum && field.maximum) {
    const numeric = field.dataType === "NUMBER" || field.dataType === "STRING";
    const minimum = numeric ? Number(field.minimum) : Date.parse(field.minimum);
    const maximum = numeric ? Number(field.maximum) : Date.parse(field.maximum);
    if (minimum > maximum) {
      return "order";
    }
  }

  return field.options.map((option) => optionError(option, field.options, published)).find(Boolean);
}

/**
 * Builds the request for one field. A published option that the base version does not contain is an explicit reuse of
 * that option; the server rejects its key otherwise.
 */
export function serializeField(field: DraftField, base?: DraftField): SchemaFieldInput {
  if (fieldError(field)) {
    throw new Error("Invalid schema field.");
  }
  const constraints: SchemaFieldInput["constraints"] = {};
  const { minimum, maximum } = normalizedBounds(field);
  if (field.dataType === "STRING") {
    if (minimum !== undefined) {
      constraints.minLength = Number(minimum);
    }
    if (maximum !== undefined) {
      constraints.maxLength = Number(maximum);
    }
  } else {
    if (minimum !== undefined) {
      constraints.minimum = minimum;
    }
    if (maximum !== undefined) {
      constraints.maximum = maximum;
    }
  }
  if (field.options.length > 0) {
    constraints.options = field.options.map(({ key, labels, published }) => ({
      key,
      labels,
      ...(published && !base?.options.some((option) => option.key === key) && { reuse: true as const }),
    }));
  }
  if (field.multiple) {
    constraints.multiple = true;
  }

  return { fieldId: field.fieldId, labels: field.labels, required: field.required, constraints };
}

function normalizedBounds({ dataType, minimum, maximum }: DraftField) {
  const normalize = (value: string) => {
    if (!value) {
      return;
    }

    return dataType === "NUMBER" || dataType === "STRING" ? Number(value) : value;
  };

  return { minimum: normalize(minimum), maximum: normalize(maximum) };
}

export function publishedOptions(registry: readonly RegisteredField[], fieldId: string): readonly EnumOption[] {
  return registry.find((field) => field.id === fieldId)?.publishedOptions ?? [];
}

export function schemaValid(fields: readonly DraftField[], registry: readonly RegisteredField[]): boolean {
  return (
    new Set(fields.map((field) => field.fieldId)).size === fields.length &&
    fields.every(
      (field) =>
        !fieldError(field, publishedOptions(registry, field.fieldId)) &&
        registry.some(
          (registered) =>
            registered.id === field.fieldId && registered.status === "ACTIVE" && registered.dataType === field.dataType,
        ),
    )
  );
}

/** One reviewed property. An absent label means that the language uses the English text. */
export type FieldDifference =
  | { property: "label"; language: string; before: string | undefined; after: string | undefined }
  | { property: "required" | "multiple"; before: boolean; after: boolean }
  | {
      property: "minimumLength" | "maximumLength" | "minimum" | "maximum";
      before: string | undefined;
      after: string | undefined;
    }
  | { property: "optionAdded" | "optionRemoved"; key: string; labels: LocalizedLabels }
  | {
      property: "optionLabel";
      key: string;
      language: string;
      before: string | undefined;
      after: string | undefined;
    };

function labelDifferences(before: LocalizedLabels, after: LocalizedLabels) {
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter((language) => before[language] !== after[language])
    .map((language) => ({ language, before: before[language], after: after[language] }));
}

/** Property-level differences between two states of the same field; options are matched by key, not by position. */
export function fieldDifferences(before: DraftField, after: DraftField): FieldDifference[] {
  const text = before.dataType === "STRING";
  const previousBounds = normalizedBounds(before);
  const nextBounds = normalizedBounds(after);

  const differences: FieldDifference[] = labelDifferences(before.labels, after.labels).map((difference) => ({
    property: "label",
    ...difference,
  }));

  for (const property of ["required", "multiple"] as const) {
    if (before[property] !== after[property]) {
      differences.push({ property, before: before[property], after: after[property] });
    }
  }
  for (const bound of ["minimum", "maximum"] as const) {
    if (previousBounds[bound] !== nextBounds[bound]) {
      differences.push({
        property: text ? `${bound}Length` : bound,
        before: previousBounds[bound]?.toString(),
        after: nextBounds[bound]?.toString(),
      });
    }
  }

  const previousOptions = new Map(before.options.map((option) => [option.key, option]));
  const nextKeys = new Set(after.options.map((option) => option.key));

  for (const { key, labels } of after.options) {
    const previous = previousOptions.get(key);
    if (previous) {
      differences.push(
        ...labelDifferences(previous.labels, labels).map((difference) => ({
          property: "optionLabel" as const,
          key,
          ...difference,
        })),
      );
    } else {
      differences.push({ property: "optionAdded", key, labels });
    }
  }
  for (const { key, labels } of before.options) {
    if (!nextKeys.has(key)) {
      differences.push({ property: "optionRemoved", key, labels });
    }
  }

  return differences;
}

export function schemaChanges(base: readonly DraftField[], draft: readonly DraftField[]) {
  const previous = new Map(base.map((field) => [field.fieldId, field]));
  const next = new Set(draft.map((field) => field.fieldId));

  return {
    added: draft.filter((field) => !previous.has(field.fieldId)),
    removed: base.filter((field) => !next.has(field.fieldId)),
    changed: draft.filter((field) => {
      const original = previous.get(field.fieldId);

      return original && fieldDifferences(original, field).length > 0;
    }),
  };
}
