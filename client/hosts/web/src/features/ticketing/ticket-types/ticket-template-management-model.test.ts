import { describe, expect, test } from "vitest";
import type { RegisteredField, TemplateVersion } from "@taskmigo/protocol";
import {
  draftFromRegistry,
  draftFromSnapshot,
  fieldError,
  fieldDifferences,
  optionError,
  publishedOption,
  serializeField,
  templateChanges,
  templateValid,
  type DraftOption,
} from "./ticket-template-management-model";

const issue = ["taskmigo/taskmigo#598"];

const registry: RegisteredField = {
  id: "field-1",
  key: "estimate",
  labels: { en: "Estimate", vi: "Ước lượng" },
  dataType: "NUMBER",
  status: "ACTIVE",
  publishedOptions: [],
};

const low = { key: "low", labels: { en: "Low", vi: "Thấp" } };
const high = { key: "high", labels: { en: "High" } };

const added = (key: string, en = key): DraftOption => ({ id: "new-" + key, key, labels: { en }, published: false });

const enumeration = {
  ...draftFromRegistry({ ...registry, dataType: "ENUM" }),
  options: [publishedOption(low), publishedOption(high)],
};

describe("Ticket Template draft", () => {
  test("preserves historical identity, labels, required and constraints", () => {
    const snapshot: TemplateVersion["fields"][number] = {
      fieldId: registry.id,
      key: registry.key,
      dataType: registry.dataType,
      labels: { en: "Old estimate", ja: "見積もり" },
      required: true,
      constraints: { minimum: 0, maximum: 12.5 },
    };

    expect(serializeField(draftFromSnapshot(snapshot))).toEqual({
      fieldId: registry.id,
      labels: { en: "Old estimate", ja: "見積もり" },
      required: true,
      constraints: { minimum: 0, maximum: 12.5 },
    });
  });

  test("validates each supported constraint type", () => {
    const field = draftFromRegistry(registry);
    expect(fieldError({ ...field, minimum: "2", maximum: "1" })).toBe("order");
    expect(fieldError({ ...field, minimum: "Infinity" })).toBe("bounds");
    expect(fieldError({ ...field, dataType: "STRING", minimum: "1.5" })).toBe("bounds");

    expect(serializeField({ ...field, dataType: "STRING", minimum: "0", maximum: "10" }).constraints).toEqual({
      minLength: 0,
      maxLength: 10,
    });

    expect(fieldError({ ...field, dataType: "DATE", minimum: "2026-02-30" })).toBe("bounds");
    expect(fieldError({ ...field, dataType: "DATETIME", minimum: "2026-12-14T12:00:00" })).toBe("bounds");
    expect(fieldError({ ...field, dataType: "DATETIME", minimum: "2026-12-14T12:00:00Z" })).toBeUndefined();
    expect(fieldError({ ...field, dataType: "BOOLEAN", minimum: "1" })).toBe("bounds");
    expect(fieldError({ ...field, dataType: "UUID", maximum: "1" })).toBe("bounds");
  });

  test(
    "refuses number bounds that would be saved as another number",
    { meta: { requirement: ["TICKET-FIELD-BR-0002"], issue: ["taskmigo/taskmigo#680"] } },
    () => {
      const field = draftFromRegistry(registry);
      expect(fieldError({ ...field, minimum: "12345678901234567890" })).toBe("digits");
      expect(fieldError({ ...field, maximum: "0.12345678901234567890" })).toBe("digits");
      expect(fieldError({ ...field, minimum: "-1.50", maximum: "+1e3" })).toBeUndefined();
    },
  );

  test(
    "requires English but accepts any other missing translation",
    { meta: { requirement: ["TICKET-FIELD-FR-0007"], issue } },
    () => {
      const field = draftFromRegistry(registry);
      expect(fieldError({ ...field, labels: { en: "Estimate" } })).toBeUndefined();
      expect(fieldError({ ...field, labels: { en: " ", vi: "Ước lượng" } })).toBe("label");
      expect(fieldError({ ...field, labels: { en: "Estimate", vi: "a".repeat(201) } })).toBe("translation");
    },
  );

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

  test(
    "reports each changed language, rule and bound but not number formatting",
    { meta: { requirement: ["TICKET-FIELD-FR-0007"], issue } },
    () => {
      const field = { ...draftFromRegistry(registry), minimum: "1.0" };

      expect(
        fieldDifferences(field, {
          ...field,
          labels: { en: "Effort", ja: "工数" },
          required: true,
          minimum: "1",
          maximum: "5",
        }),
      ).toEqual([
        { property: "label", language: "en", before: "Estimate", after: "Effort" },
        { property: "label", language: "vi", before: "Ước lượng", after: undefined },
        { property: "label", language: "ja", before: undefined, after: "工数" },
        { property: "required", before: false, after: true },
        { property: "maximum", before: undefined, after: "5" },
      ]);
    },
  );
});

function check(option: DraftOption, others: DraftOption[] = []) {
  return optionError(option, [option, ...others]);
}

describe("ENUM options", { meta: { requirement: ["TICKET-FIELD-FR-0008"], issue } }, () => {
  test("requires distinct keys and an English label for each option", () => {
    expect(check(added("low"))).toBeUndefined();
    expect(check(added(" "))).toBe("optionKey");
    expect(check(added("a".repeat(201)))).toBe("optionKey");
    expect(check(added("low"), [publishedOption(low)])).toBe("optionsUnique");
    expect(check(added("low", " "))).toBe("optionLabel");
    expect(fieldError({ ...enumeration, options: [added("low", " ")] })).toBe("optionLabel");
  });

  test("reserves published keys until the same option is reused on purpose", () => {
    const base = { ...enumeration, options: [publishedOption(low)] };
    const retyped = { ...base, options: [...base.options, added("high", "Highest")] };
    expect(fieldError(retyped, [low, high])).toBe("optionReserved");
    expect(templateValid([retyped], [{ ...registry, dataType: "ENUM", publishedOptions: [low, high] }])).toBe(false);

    const reused = { ...base, options: [...base.options, publishedOption(high), added("critical")] };
    expect(fieldError(reused, [low, high])).toBeUndefined();

    expect(serializeField(reused, base).constraints?.options).toEqual([
      low,
      { ...high, reuse: true },
      { key: "critical", labels: { en: "critical" } },
    ]);
  });

  test("matches options by key, so relabeling is not a removal and order does not matter", () => {
    expect(fieldDifferences(enumeration, { ...enumeration, options: enumeration.options.toReversed() })).toEqual([]);

    const relabeled = publishedOption({ key: "high", labels: { en: "High", vi: "Cao" } });

    expect(fieldDifferences(enumeration, { ...enumeration, options: [relabeled, added("critical")] })).toEqual([
      { property: "optionLabel", key: "high", language: "vi", before: undefined, after: "Cao" },
      { property: "optionAdded", key: "critical", labels: { en: "critical" } },
      { property: "optionRemoved", ...low },
    ]);
  });
});

test(
  "reviews and sends a selection mode change on its own",
  { meta: { requirement: ["TICKET-FIELD-FR-0009"], issue } },
  () => {
    const multiple = { ...enumeration, multiple: true };

    expect(fieldDifferences(enumeration, multiple)).toEqual([{ property: "multiple", before: false, after: true }]);
    expect(templateChanges([enumeration], [multiple]).changed).toEqual([multiple]);
    expect(serializeField(multiple, enumeration).constraints).toEqual({ options: [low, high], multiple: true });
    expect(serializeField(enumeration, enumeration).constraints).not.toHaveProperty("multiple");
  },
);
