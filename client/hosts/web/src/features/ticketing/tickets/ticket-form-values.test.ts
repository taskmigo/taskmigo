import { describe, expect, it } from "vitest";
import type { Ticket } from "#/features/ticketing/model.ts";
import { fieldInputValue, readTicketCreation, readTicketPatch, type TemplateField } from "./ticket-form-values";

const fields: TemplateField[] = [
  { key: "description", label: "Description", dataType: "STRING", required: false },
  { key: "effort", label: "Effort", dataType: "NUMBER", required: false },
  { key: "approved", label: "Approved", dataType: "BOOLEAN", required: true },
  { key: "severity", label: "Severity", dataType: "ENUM", required: true, constraints: { options: ["low", "high"] } },
  { key: "due", label: "Due", dataType: "DATE", required: false },
  { key: "scheduled", label: "Scheduled", dataType: "DATETIME", required: false },
  { key: "reference", label: "Reference", dataType: "UUID", required: false },
];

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
    expect(readTicketPatch(existingForm(), fields, original)).toEqual({});
  });

  it(
    "requires authoritative resolution for edited date-time values",
    { meta: { requirement: ["GENERAL-AC-0006"] } },
    () => {
      const form = existingForm();
      form.set("field:scheduled", "2026-11-01T01:30");
      expect(() => readTicketPatch(form, fields, original)).toThrow("must be resolved to an instant");
      form.set("field:scheduled", "__unresolved_datetime__");
      expect(() => readTicketPatch(form, fields, original)).toThrow("must be resolved to an instant");
      form.set("field:scheduled", "2026-11-01T06:30:00Z");
      expect(readTicketPatch(form, fields, original)).toEqual({ customFields: { scheduled: "2026-11-01T06:30:00Z" } });
    },
  );

  it("sends only changed common fields and explicitly clears optional values", () => {
    const form = existingForm();
    form.set("title", "Changed");
    form.set("field:description", "");
    form.set("field:severity", "high");

    expect(readTicketPatch(form, fields, original)).toEqual({
      title: "Changed",
      // oxlint-disable-next-line unicorn/no-null
      customFields: { description: null, severity: "high" },
    });
  });

  it("preserves zero and false as typed creation values", () => {
    const form = existingForm();
    form.set("field:description", "");
    const created = readTicketCreation(form, fields);
    expect(created.customFields).toMatchObject({ effort: 0, approved: false, severity: "low" });
    expect(created.customFields).not.toHaveProperty("description");
  });

  it("sends false and zero rather than removing them on update", () => {
    const form = existingForm();
    const previous = { ...original, customFields: { ...original.customFields, effort: 3, approved: true } };
    expect(readTicketPatch(form, fields, previous)).toEqual({ customFields: { effort: 0, approved: false } });
  });

  it("rejects clearing required fields and undeclared ENUM options", () => {
    const form = existingForm();
    form.set("field:approved", "");
    expect(() => readTicketPatch(form, fields, original)).toThrow("Approved is required.");
    form.set("field:approved", "false");
    form.set("field:severity", "unknown");
    expect(() => readTicketPatch(form, fields, original)).toThrow("Severity must be a declared option.");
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

      expect(() => readTicketPatch(form, constrained, original)).toThrow(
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

      expect(() => readTicketPatch(form, constrained, original)).not.toThrow();
    },
  );

  it("does not accept a missing rendered input as a clear operation", () => {
    const form = existingForm();
    const incomplete = new FormData();
    incomplete.set("title", String(form.get("title")));
    incomplete.set("status", String(form.get("status")));
    expect(() => readTicketPatch(incomplete, fields, original)).toThrow("Missing form control for Description.");
  });
});
