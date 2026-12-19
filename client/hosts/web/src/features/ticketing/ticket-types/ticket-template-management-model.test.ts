import { describe, expect, test } from "vitest";
import type { RegisteredField, TemplateVersion } from "@taskmigo/protocol";
import {
  draftFromRegistry,
  draftFromSnapshot,
  fieldError,
  fieldDifferences,
  serializeField,
  templateChanges,
  templateValid,
} from "./ticket-template-management-model";

const registry: RegisteredField = {
  id: "field-1",
  key: "estimate",
  label: "Estimate",
  dataType: "NUMBER",
  status: "ACTIVE",
};

describe("Ticket Template draft", () => {
  test("preserves historical identity, label, required and constraints", () => {
    const snapshot: TemplateVersion["fields"][number] = {
      fieldId: registry.id,
      key: registry.key,
      dataType: registry.dataType,
      label: "Old estimate",
      required: true,
      constraints: { minimum: 0, maximum: 12.5 },
    };

    expect(serializeField(draftFromSnapshot(snapshot))).toEqual({
      fieldId: registry.id,
      label: "Old estimate",
      required: true,
      constraints: { minimum: 0, maximum: 12.5 },
    });
  });

  test("validates each supported constraint type", () => {
    const field = draftFromRegistry(registry);
    expect(fieldError({ ...field, minimum: "2", maximum: "1" })).toBeDefined();
    expect(fieldError({ ...field, minimum: "Infinity" })).toBeDefined();
    expect(fieldError({ ...field, dataType: "STRING", minimum: "1.5" })).toBeDefined();

    expect(serializeField({ ...field, dataType: "STRING", minimum: "0", maximum: "10" }).constraints).toEqual({
      minLength: 0,
      maxLength: 10,
    });

    expect(fieldError({ ...field, dataType: "DATE", minimum: "2026-02-30" })).toBeDefined();
    expect(fieldError({ ...field, dataType: "DATETIME", minimum: "2026-12-14T12:00:00" })).toBeDefined();
    expect(fieldError({ ...field, dataType: "DATETIME", minimum: "2026-12-14T12:00:00Z" })).toBeUndefined();
    expect(fieldError({ ...field, dataType: "BOOLEAN", minimum: "1" })).toBeDefined();
    expect(fieldError({ ...field, dataType: "UUID", maximum: "1" })).toBeDefined();

    expect(
      fieldError({
        ...field,
        dataType: "ENUM",
        options: [
          { id: "1", value: "a" },
          { id: "2", value: "a" },
        ],
      }),
    ).toBeDefined();

    expect(fieldError({ ...field, dataType: "ENUM", options: [{ id: "1", value: "" }] })).toBeDefined();

    expect(
      serializeField({
        ...field,
        dataType: "ENUM",
        options: [
          { id: "1", value: "a" },
          { id: "2", value: "b" },
        ],
      }).constraints,
    ).toEqual({
      options: ["a", "b"],
    });
  });

  test("rejects duplicate, missing and archived members", () => {
    const field = draftFromRegistry(registry);
    expect(templateValid([field], [registry])).toBe(true);
    expect(templateValid([field, field], [registry])).toBe(false);
    expect(templateValid([field], [])).toBe(false);
    expect(templateValid([field], [{ ...registry, status: "ARCHIVED" }])).toBe(false);
    expect(templateValid([], [])).toBe(true);
  });

  test("detects meaningful changes independent of membership order and numeric formatting", () => {
    const one = { ...draftFromRegistry(registry), minimum: "1.0" };
    const two = { ...one, fieldId: "field-2" };

    expect(templateChanges([one, two], [two, { ...one, minimum: "1" }])).toEqual({
      added: [],
      removed: [],
      changed: [],
    });

    expect(templateChanges([one, two], [{ ...one, required: true }])).toMatchObject({
      removed: [two],
      changed: [{ fieldId: one.fieldId, required: true }],
    });
  });

  test("reports individual changed properties without treating formatting or option IDs as changes", () => {
    const field = { ...draftFromRegistry(registry), minimum: "1.0" };

    expect(fieldDifferences(field, { ...field, label: "Effort", required: true, minimum: "1", maximum: "5" })).toEqual([
      { property: "label", before: "Estimate", after: "Effort" },
      { property: "required", before: "no", after: "yes" },
      { property: "maximum", before: "—", after: "5" },
    ]);
  });

  test("includes added and removed rules and distinguishes option values from option identity", () => {
    const field = {
      ...draftFromRegistry({ ...registry, dataType: "ENUM" }),
      options: [{ id: "1", value: "a,b" }],
      required: true,
    };

    expect(fieldDifferences(undefined, field)).toEqual([
      { property: "label", before: "—", after: "Estimate" },
      { property: "required", before: "—", after: "yes" },
      { property: "allowedOptions", before: "—", after: '["a,b"]' },
    ]);

    expect(fieldDifferences(field, { ...field, options: [{ id: "2", value: "a,b" }] })).toEqual([]);

    expect(
      fieldDifferences(field, {
        ...field,
        options: [
          { id: "2", value: "a" },
          { id: "3", value: "b" },
        ],
      }),
    ).toEqual([{ property: "allowedOptions", before: '["a,b"]', after: '["a","b"]' }]);

    expect(fieldDifferences(field)).toEqual([
      { property: "label", before: "Estimate", after: "—" },
      { property: "required", before: "yes", after: "—" },
      { property: "allowedOptions", before: '["a,b"]', after: "—" },
    ]);
  });
});
