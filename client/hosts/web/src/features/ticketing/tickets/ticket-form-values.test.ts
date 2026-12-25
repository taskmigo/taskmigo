import { describe, expect, it } from "vitest";
import type { Ticket } from "#/features/ticketing/model.ts";
import type { LocalizedLabels } from "@taskmigo/protocol";
import {
  initialFieldValues,
  optionText,
  readingProblem,
  readTicketCreation,
  readTicketPatch,
  selectedKeys,
  type TemplateField,
  type TicketValues,
} from "./ticket-form-values";

const fields: TemplateField[] = [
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

const english = (labels: LocalizedLabels) => labels.en;

const original: Ticket = {
  id: "ticket-id",
  ticketTypeId: "type-id",
  title: "Original",
  status: "Open",
  updatedAt: "2026-12-06T10:00:00Z",
  customFields: {
    description: "Historical description",
    effort: 0,
    approved: false,
    severity: "low",
    due: "2026-12-31",
    scheduled: "2026-12-06T10:12:34.123456Z",
    reference: "00000000-0000-4000-8000-000000000001",
    unrendered: "must not be removed",
  },
};

/** The values of an unchanged form, with the given fields replaced. */
function entered(changes: TicketValues["fields"] = {}): TicketValues {
  return {
    title: original.title,
    status: original.status,
    fields: { ...initialFieldValues(fields, original.customFields), ...changes },
  };
}

describe("Ticket form serialization", () => {
  it("omits unchanged values, including false, zero and a sub-millisecond historical instant", () => {
    expect(readTicketPatch(entered(), fields, original, english)).toEqual({});
  });

  it("sends only changed common fields and explicitly clears optional values", () => {
    const values = { ...entered({ description: "", severity: "high" }), title: "Changed" };

    expect(readTicketPatch(values, fields, original, english)).toEqual({
      title: "Changed",
      // oxlint-disable-next-line unicorn/no-null
      customFields: { description: null, severity: "high" },
    });
  });

  it("preserves zero and false as typed creation values", () => {
    const created = readTicketCreation(entered({ description: "" }), fields, english);
    expect(created.customFields).toMatchObject({ effort: 0, approved: false, severity: "low" });
    expect(created.customFields).not.toHaveProperty("description");
  });

  it("sends false and zero rather than removing them on update", () => {
    const previous = { ...original, customFields: { ...original.customFields, effort: 3, approved: true } };

    expect(readTicketPatch(entered(), fields, previous, english)).toEqual({
      customFields: { effort: 0, approved: false },
    });
  });

  it("rejects clearing required fields and undeclared ENUM options", () => {
    expect(() => readTicketPatch(entered({ approved: "" }), fields, original, english)).toThrow(
      "Approved is required.",
    );

    expect(() => readTicketPatch(entered({ severity: "unknown" }), fields, original, english)).toThrow(
      "Severity must be a declared option.",
    );
  });

  it(
    "validates Markdown length without relying on native input attributes",
    { meta: { requirement: ["TICKET-FIELD-BR-0002", "TICKET-UI-0002"] } },
    () => {
      const values = entered({ description: "x" });

      const constrained = fields.map((field) =>
        field.key === "description" ? { ...field, constraints: { minLength: 3 } } : field,
      );

      expect(() => readTicketPatch(values, constrained, original, english)).toThrow(
        "Description must contain at least 3 characters.",
      );
    },
  );

  it(
    "counts emoji as single characters against the maximum length",
    { meta: { requirement: ["GENERAL-AC-0001"], issue: ["taskmigo/taskmigo#560"] } },
    () => {
      const values = entered({ description: "\u{1F923}".repeat(10) });

      const constrained = fields.map((field) =>
        field.key === "description" ? { ...field, constraints: { maxLength: 10 } } : field,
      );

      expect(() => readTicketPatch(values, constrained, original, english)).not.toThrow();
    },
  );

  it("does not accept a missing rendered input as a clear operation", () => {
    expect(() => readTicketPatch({ ...entered(), fields: {} }, fields, original, english)).toThrow(
      "Missing form control for Description.",
    );
  });

  it("names the reason why the values cannot be sent", () => {
    expect(readingProblem(() => readTicketCreation({ ...entered(), title: " " }, fields, english))).toBe(
      "Title is required.",
    );

    expect(readingProblem(() => readTicketCreation(entered(), fields, english))).toBeUndefined();
  });

  describe(
    "Multiple ENUM",
    { meta: { requirement: ["TICKET-FIELD-FR-0009"], issue: ["taskmigo/taskmigo#598"] } },
    () => {
      const options = ["web", "api", "mobile"].map((key) => ({ key, labels: { en: key.toUpperCase() } }));

      const components: TemplateField = {
        key: "components",
        labels: { en: "Components", vi: "Thành phần" },
        dataType: "ENUM",
        required: false,
        constraints: { multiple: true, options },
      };

      const stored: Ticket = { ...original, customFields: { components: ["web", "mobile"] } };

      it("sends distinct keys in the declared order and skips a selection that did not change", () => {
        expect(
          readTicketCreation(entered({ components: ["mobile", "web"] }), [components], english).customFields,
        ).toEqual({
          components: ["web", "mobile"],
        });

        expect(readTicketPatch(entered({ components: ["mobile", "web"] }), [components], stored, english)).toEqual({});

        expect(readTicketPatch(entered({ components: ["api"] }), [components], stored, english)).toEqual({
          customFields: { components: ["api"] },
        });
      });

      it("clears an optional selection explicitly and omits it on creation", () => {
        expect(readTicketPatch(entered({ components: [] }), [components], stored, english)).toEqual({
          // oxlint-disable-next-line unicorn/no-null
          customFields: { components: null },
        });

        expect(readTicketCreation(entered({ components: [] }), [components], english).customFields).toEqual({});
      });

      it("requires at least one declared key", () => {
        const required = { ...components, required: true };

        expect(() => readTicketPatch(entered({ components: [] }), [required], stored, english)).toThrow(
          "Components is required.",
        );

        expect(() =>
          readTicketPatch(entered({ components: ["unknown"] }), [components], stored, (labels) => labels["vi"] ?? ""),
        ).toThrow("Thành phần must be a declared option.");
      });

      it("starts with the stored keys that its Template version declares", () => {
        expect(initialFieldValues([components], { components: ["mobile", "retired", "web"] })).toEqual({
          components: ["web", "mobile"],
        });

        expect(initialFieldValues([components])).toEqual({ components: [] });
      });

      it("shows each stored key with the label of its own Template version", () => {
        expect(selectedKeys(["web", "api"]).map((key) => optionText(components, key, english))).toEqual(["WEB", "API"]);
        expect(optionText(components, "retired", english)).toBe("retired");
        expect(selectedKeys("web")).toEqual(["web"]);
      });
    },
  );
});

function readEffort(raw: string) {
  const form = existingForm();
  form.set("field:effort", raw);

  return readTicketCreation(form, fields, english).customFields["effort"];
}

describe("long numbers", { meta: { requirement: ["TICKET-FIELD-BR-0002"], issue: ["taskmigo/taskmigo#680"] } }, () => {
  it.each(["12345678901234567890", "9007199254740993", "0.12345678901234567890", "1e-400"])(
    "refuses %s, which would be saved as another number",
    (raw) => {
      expect(() => readEffort(raw)).toThrow("Effort has too many digits to be saved exactly.");
    },
  );

  it.each([
    ["9007199254740992", 9_007_199_254_740_992],
    ["0.1", 0.1],
    ["-007.50", -7.5],
    ["1.5e3", 1500],
    ["1e21", 1e21],
    ["12345678901234500000", 12_345_678_901_234_500_000],
    ["0.000", 0],
  ])("saves %s unchanged", (raw, value) => {
    expect(readEffort(raw)).toBe(value);
  });
});
