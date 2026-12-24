import { describe, expect, it } from "vitest";
import {
  initialDynamicValues,
  optionText,
  selectedKeys,
  submittedDynamicValues,
  type DynamicValues,
  type ValueDefinition,
} from "./dynamic-values.ts";

const definitions: ValueDefinition[] = [
  { key: "description", labels: { en: "Description" }, dataType: "STRING", required: false },
  { key: "effort", labels: { en: "Effort" }, dataType: "NUMBER", required: false },
  { key: "approved", labels: { en: "Approved" }, dataType: "BOOLEAN", required: true },
  {
    key: "severity",
    labels: { en: "Severity" },
    dataType: "ENUM",
    required: true,
    constraints: {
      options: [
        { key: "low", labels: { en: "Low" } },
        { key: "high", labels: { en: "High" } },
      ],
    },
  },
  { key: "due", labels: { en: "Due" }, dataType: "DATE", required: false },
  { key: "scheduled", labels: { en: "Scheduled" }, dataType: "DATETIME", required: false },
  { key: "reference", labels: { en: "Reference" }, dataType: "UUID", required: false },
];

const stored = {
  description: "Historical description",
  effort: 0,
  approved: false,
  severity: "low",
  due: "2026-12-31",
  scheduled: "2026-12-06T10:12:34.123456Z",
  reference: "00000000-0000-4000-8000-000000000001",
  undefined: "must not be removed",
};

function changes(edits: DynamicValues, previous: Record<string, unknown> = stored, known = definitions) {
  return submittedDynamicValues(known, { ...initialDynamicValues(known, previous), ...edits }, "en", previous);
}

function created(edits: DynamicValues) {
  return submittedDynamicValues(definitions, { ...initialDynamicValues(definitions, stored), ...edits }, "en");
}

function constrained(constraints: ValueDefinition["constraints"]) {
  return definitions.map((definition) =>
    definition.key === "description" ? { ...definition, constraints } : definition,
  );
}

describe("dynamic values", () => {
  it("omits unchanged values, including false, zero and a sub-millisecond historical instant", () => {
    expect(changes({})).toEqual({});
  });

  it("sends only changed values and explicitly clears optional ones", () => {
    // oxlint-disable-next-line unicorn/no-null
    expect(changes({ description: "", severity: "high" })).toEqual({ description: null, severity: "high" });
  });

  it("preserves zero and false as typed values of a new record", () => {
    const values = created({ description: "" });
    expect(values).toMatchObject({ effort: 0, approved: false, severity: "low" });
    expect(values).not.toHaveProperty("description");
  });

  it("sends false and zero rather than removing them", () => {
    expect(changes({ effort: "0", approved: "false" }, { ...stored, effort: 3, approved: true })).toEqual({
      effort: 0,
      approved: false,
    });
  });

  it("rejects clearing required values, blank required texts and undeclared options", () => {
    expect(() => changes({ approved: "" })).toThrow("Approved: required");
    expect(() => changes({ severity: "unknown" })).toThrow("Severity: option");
    const required = definitions.map((definition) => ({ ...definition, required: true }));
    expect(() => changes({ description: "  " }, stored, required)).toThrow("Description: required");
  });

  it(
    "validates the length of a text without relying on native input attributes",
    { meta: { requirement: ["TICKET-FIELD-BR-0002", "TICKET-UI-0002"] } },
    () => {
      expect(() => changes({ description: "x" }, stored, constrained({ minLength: 3 }))).toThrow(
        "Description: minLength",
      );
    },
  );

  it(
    "counts emoji as single characters against the maximum length",
    { meta: { requirement: ["GENERAL-AC-0001"], issue: ["taskmigo/taskmigo#560"] } },
    () => {
      expect(() =>
        changes({ description: "\u{1F923}".repeat(10) }, stored, constrained({ maxLength: 10 })),
      ).not.toThrow();
    },
  );

  it("does not clear a value that the form did not show", () => {
    expect(submittedDynamicValues(definitions, {}, "en", stored)).toEqual({});
  });

  it("leaves out what the user did not touch, unless it is required", () => {
    const optional = definitions.map((definition) => ({ ...definition, required: false }));

    expect(submittedDynamicValues(optional, {}, "en")).toEqual({});

    const required = optional.slice(0, 1).map((definition) => ({ ...definition, required: true }));

    expect(() => submittedDynamicValues(required, {}, "en")).toThrow("required");
  });

  describe(
    "with several options",
    { meta: { requirement: ["TICKET-FIELD-FR-0009"], issue: ["taskmigo/taskmigo#598"] } },
    () => {
      const components: ValueDefinition = {
        key: "components",
        labels: { en: "Components", vi: "Thành phần" },
        dataType: "ENUM",
        required: false,
        constraints: {
          multiple: true,
          options: ["web", "api", "mobile"].map((key) => ({ key, labels: { en: key.toUpperCase() } })),
        },
      };

      const previous = { components: ["web", "mobile"] };

      it("sends distinct keys in the declared order and skips a choice that did not change", () => {
        expect(submittedDynamicValues([components], { components: ["mobile", "web"] }, "en")).toEqual({
          components: ["web", "mobile"],
        });

        expect(changes({ components: ["mobile", "web"] }, previous, [components])).toEqual({});
        expect(changes({ components: ["api"] }, previous, [components])).toEqual({ components: ["api"] });
      });

      it("clears an optional choice explicitly and omits it for a new record", () => {
        // oxlint-disable-next-line unicorn/no-null
        expect(changes({ components: [] }, previous, [components])).toEqual({ components: null });
        expect(submittedDynamicValues([components], { components: [] }, "en")).toEqual({});
      });

      it("requires at least one declared key", () => {
        expect(() => changes({ components: [] }, previous, [{ ...components, required: true }])).toThrow(
          "Components: required",
        );

        expect(() => submittedDynamicValues([components], { components: ["unknown"] }, "vi")).toThrow(
          "Thành phần: option",
        );
      });

      it("shows each stored key with the label of its own definition", () => {
        expect(selectedKeys(["web", "api"]).map((key) => optionText(components, key, "en"))).toEqual(["WEB", "API"]);
        expect(optionText(components, "retired", "en")).toBe("retired");
        expect(selectedKeys("web")).toEqual(["web"]);
      });
    },
  );
});
