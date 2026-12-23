import { describe, expect, it } from "vitest";
import type { Ticket } from "#/features/ticketing/model.ts";
import type { LocalizedLabels } from "@taskmigo/protocol";
import {
  fieldInputValue,
  optionText,
  readTicketCreation,
  readTicketPatch,
  selectedKeys,
  type TemplateField,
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

function existingForm() {
  const form = new FormData();
  form.set("title", original.title);
  form.set("status", original.status);
  for (const field of fields) {
    form.set("field:" + field.key, fieldInputValue(field, original.customFields?.[field.key]));
  }

  return form;
}

describe("Ticket form serialization", () => {
  it("omits unchanged values, including false, zero and a sub-millisecond historical instant", () => {
    expect(readTicketPatch(existingForm(), fields, original, english)).toEqual({});
  });

  it("sends only changed common fields and explicitly clears optional values", () => {
    const form = existingForm();
    form.set("title", "Changed");
    form.set("field:description", "");
    form.set("field:severity", "high");

    expect(readTicketPatch(form, fields, original, english)).toEqual({
      title: "Changed",
      // oxlint-disable-next-line unicorn/no-null
      customFields: { description: null, severity: "high" },
    });
  });

  it("preserves zero and false as typed creation values", () => {
    const form = existingForm();
    form.set("field:description", "");
    const created = readTicketCreation(form, fields, english);
    expect(created.customFields).toMatchObject({ effort: 0, approved: false, severity: "low" });
    expect(created.customFields).not.toHaveProperty("description");
  });

  it("sends false and zero rather than removing them on update", () => {
    const form = existingForm();
    const previous = { ...original, customFields: { ...original.customFields, effort: 3, approved: true } };
    expect(readTicketPatch(form, fields, previous, english)).toEqual({ customFields: { effort: 0, approved: false } });
  });

  it("rejects clearing required fields and undeclared ENUM options", () => {
    const form = existingForm();
    form.set("field:approved", "");
    expect(() => readTicketPatch(form, fields, original, english)).toThrow("Approved is required.");
    form.set("field:approved", "false");
    form.set("field:severity", "unknown");
    expect(() => readTicketPatch(form, fields, original, english)).toThrow("Severity must be a declared option.");
  });

  it(
    "validates Markdown length without relying on native input attributes",
    { meta: { requirement: ["TICKET-FIELD-BR-0002", "TICKET-UI-0002"] } },
    () => {
      const form = existingForm();
      form.set("field:description", "x");

      const constrained = fields.map((field) =>
        field.key === "description" ? { ...field, constraints: { minLength: 3 } } : field,
      );

      expect(() => readTicketPatch(form, constrained, original, english)).toThrow(
        "Description must contain at least 3 characters.",
      );
    },
  );

  it(
    "counts emoji as single characters against the maximum length",
    { meta: { requirement: ["GENERAL-AC-0001"], issue: ["taskmigo/taskmigo#560"] } },
    () => {
      const form = existingForm();
      form.set("field:description", "\u{1F923}".repeat(10));

      const constrained = fields.map((field) =>
        field.key === "description" ? { ...field, constraints: { maxLength: 10 } } : field,
      );

      expect(() => readTicketPatch(form, constrained, original, english)).not.toThrow();
    },
  );

  it("does not accept a missing rendered input as a clear operation", () => {
    const form = existingForm();
    const incomplete = new FormData();
    incomplete.set("title", String(form.get("title")));
    incomplete.set("status", String(form.get("status")));

    expect(() => readTicketPatch(incomplete, fields, original, english)).toThrow(
      "Missing form control for Description.",
    );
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

      // The empty entry marks the control as rendered.
      function selection(...keys: string[]) {
        const form = new FormData();
        form.set("title", original.title);
        form.set("status", original.status);
        for (const key of ["", ...keys]) {
          form.append("field:components", key);
        }

        return form;
      }

      it("sends distinct keys in the declared order and skips a selection that did not change", () => {
        expect(readTicketCreation(selection("mobile", "web"), [components], english).customFields).toEqual({
          components: ["web", "mobile"],
        });

        expect(readTicketPatch(selection("mobile", "web"), [components], stored, english)).toEqual({});

        expect(readTicketPatch(selection("api"), [components], stored, english)).toEqual({
          customFields: { components: ["api"] },
        });
      });

      it("clears an optional selection explicitly and omits it on creation", () => {
        expect(readTicketPatch(selection(), [components], stored, english)).toEqual({
          // oxlint-disable-next-line unicorn/no-null
          customFields: { components: null },
        });

        expect(readTicketCreation(selection(), [components], english).customFields).toEqual({});
      });

      it("requires at least one declared key", () => {
        const required = { ...components, required: true };
        expect(() => readTicketPatch(selection(), [required], stored, english)).toThrow("Components is required.");

        expect(() =>
          readTicketPatch(selection("unknown"), [components], stored, (labels) => labels["vi"] ?? ""),
        ).toThrow("Thành phần must be a declared option.");
      });

      it("shows each stored key with the label of its own Template version", () => {
        expect(selectedKeys(["web", "api"]).map((key) => optionText(components, key, english))).toEqual(["WEB", "API"]);
        expect(optionText(components, "retired", english)).toBe("retired");
        expect(selectedKeys("web")).toEqual(["web"]);
      });
    },
  );
});
