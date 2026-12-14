import type { FieldDataType, RegisteredField, TemplateFieldInput, TemplateVersion } from "@taskmigo/protocol";
import { z } from "zod";

export type TemplateDraftField = {
  fieldId: string;
  key: string;
  dataType: FieldDataType;
  label: string;
  required: boolean;
  minimum: string;
  maximum: string;
  options: { id: string; value: string }[];
};

type SnapshotField = TemplateVersion["fields"][number];

function constraintText(value: unknown): string {
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

export function draftFromSnapshot(field: SnapshotField): TemplateDraftField {
  const constraints = field.constraints ?? {};
  const options = constraints.options;

  return {
    fieldId: field.fieldId,
    key: field.key,
    dataType: field.dataType,
    label: field.label,
    required: field.required,
    minimum: constraintText(field.dataType === "STRING" ? constraints.minLength : constraints.minimum),
    maximum: constraintText(field.dataType === "STRING" ? constraints.maxLength : constraints.maximum),
    options: (options ?? []).map((value, index) => ({ id: field.fieldId + "-" + index, value })),
  };
}

export function draftFromRegistry(field: RegisteredField): TemplateDraftField {
  return {
    fieldId: field.id,
    key: field.key,
    dataType: field.dataType,
    label: field.label,
    required: false,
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

export function fieldError(field: TemplateDraftField): string | undefined {
  if (!field.label.trim()) {
    return "Enter a field label.";
  }
  if (!validBound(field.dataType, field.minimum) || !validBound(field.dataType, field.maximum)) {
    return "Enter valid bounds for this field type.";
  }
  if (field.minimum && field.maximum) {
    const numeric = field.dataType === "NUMBER" || field.dataType === "STRING";
    const minimum = numeric ? Number(field.minimum) : Date.parse(field.minimum);
    const maximum = numeric ? Number(field.maximum) : Date.parse(field.maximum);
    if (minimum > maximum) {
      return "Minimum cannot exceed maximum.";
    }
  }
  if (field.options.length > 0) {
    if (field.dataType !== "ENUM" || field.options.some((option) => !option.value.trim())) {
      return "Enter nonblank enum options.";
    }
    if (new Set(field.options.map((option) => option.value)).size !== field.options.length) {
      return "Enum options must be unique.";
    }
  }

  return undefined;
}

export function serializeField(field: TemplateDraftField): TemplateFieldInput {
  if (fieldError(field)) {
    throw new Error("Invalid Template field.");
  }
  const constraints: NonNullable<TemplateFieldInput["constraints"]> = {};
  if (field.dataType === "STRING") {
    if (field.minimum) {
      constraints.minLength = Number(field.minimum);
    }
    if (field.maximum) {
      constraints.maxLength = Number(field.maximum);
    }
  } else {
    if (field.minimum) {
      constraints.minimum = field.dataType === "NUMBER" ? Number(field.minimum) : field.minimum;
    }
    if (field.maximum) {
      constraints.maximum = field.dataType === "NUMBER" ? Number(field.maximum) : field.maximum;
    }
  }
  if (field.options.length > 0) {
    constraints.options = field.options.map((option) => option.value);
  }

  return { fieldId: field.fieldId, label: field.label, required: field.required, constraints };
}

export function templateValid(fields: readonly TemplateDraftField[], registry: readonly RegisteredField[]): boolean {
  return (
    new Set(fields.map((field) => field.fieldId)).size === fields.length &&
    fields.every(
      (field) =>
        !fieldError(field) &&
        registry.some(
          (registered) =>
            registered.id === field.fieldId && registered.status === "ACTIVE" && registered.dataType === field.dataType,
        ),
    )
  );
}

export function templateChanges(base: readonly TemplateDraftField[], draft: readonly TemplateDraftField[]) {
  const previous = new Map(base.map((field) => [field.fieldId, field]));
  const next = new Map(draft.map((field) => [field.fieldId, field]));
  const added = draft.filter((field) => !previous.has(field.fieldId));
  const removed = base.filter((field) => !next.has(field.fieldId));

  const changed = draft.filter((field) => {
    const original = previous.get(field.fieldId);

    return (
      original &&
      !fieldError(field) &&
      JSON.stringify(serializeField(original)) !== JSON.stringify(serializeField(field))
    );
  });

  return { added, removed, changed };
}

/** Property-level differences use serialized rules, not transient inspector IDs. */
export function fieldDifferences(before: TemplateDraftField | undefined, after?: TemplateDraftField) {
  const original = before && !fieldError(before) ? serializeField(before) : undefined;
  const updated = after && !fieldError(after) ? serializeField(after) : undefined;

  const entries = [
    { label: "Label", before: before?.label, after: after?.label },
    {
      label: "Required",
      before: before && (before.required ? "Yes" : "No"),
      after: after && (after.required ? "Yes" : "No"),
    },
    { label: "Minimum length", before: original?.constraints?.minLength, after: updated?.constraints?.minLength },
    { label: "Maximum length", before: original?.constraints?.maxLength, after: updated?.constraints?.maxLength },
    { label: "Minimum", before: original?.constraints?.minimum, after: updated?.constraints?.minimum },
    { label: "Maximum", before: original?.constraints?.maximum, after: updated?.constraints?.maximum },
    { label: "Allowed options", before: original?.constraints?.options, after: updated?.constraints?.options },
  ];

  return entries
    .filter((entry) => JSON.stringify(entry.before) !== JSON.stringify(entry.after))
    .map((entry) => ({
      label: entry.label,
      before: Array.isArray(entry.before) ? JSON.stringify(entry.before) : String(entry.before ?? "—"),
      after: Array.isArray(entry.after) ? JSON.stringify(entry.after) : String(entry.after ?? "—"),
    }));
}
