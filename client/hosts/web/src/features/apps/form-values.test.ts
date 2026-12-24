import { describe, expect, it } from "vitest";
import { formField } from "./form-fields.ts";
import {
  checkFormReferences,
  chosenRecords,
  initialValues,
  isComplete,
  submittedInput,
  submittedValues,
} from "./form-values.ts";

const texts = { label: "name", loading: "", failed: "", empty: "" };

const picker = {
  operation: "groups.list",
  title: "",
  description: "",
  selectedLabel: "",
  searchLabel: "",
  empty: "",
};

const kind = (name: string) => ({
  name,
  label: name,
  icon: "users",
  assigned: `${name}.assigned`,
  addLabel: "Add",
  picker,
});

const fields = [
  { name: "firstName", type: "text", label: "First name", required: true },
  { name: "email", type: "email", label: "Email", value: "emails", list: "first" },
  { name: "access", type: "relations", label: "Access", searchLabel: "", relations: [kind("groups"), kind("roles")] },
].map((field) => formField.parse(field));

const choice = (id: string) => ({ id, code: id, displayName: id });

const ada = {
  firstName: "Ada",
  emails: ["ada@example.test", "ada.l@example.test"],
  groups: { assigned: [choice("g1"), choice("g2")] },
  roles: { assigned: [choice("r1")] },
};

const source = { record: ada, locale: "en" };
const empty = { locale: "en" };

const input = {
  id: "42",
  firstName: "$form.firstName",
  emails: "$form.email",
  groupIds: "$form.access.groups",
  roleIds: "$form.access.roles",
};

/** What saving sends when the user changed these values. */
function changed(edits: object) {
  const original = initialValues(fields, source);

  return submittedInput(
    input,
    { form: submittedValues(fields, { ...original, ...edits }, source, true) },
    { original: { form: submittedValues(fields, original, source, true) } },
  );
}

describe("the values of a form", () => {
  it("are complete once every required field has more than spaces", () => {
    const values = initialValues(fields, empty);

    expect(isComplete(fields, { ...values, firstName: "  " })).toBe(false);
    expect(isComplete(fields, { ...values, firstName: "Ada" })).toBe(true);
  });

  it("may stay empty when the record never had them", () => {
    const original = initialValues(fields, empty);

    expect(isComplete(fields, { ...original, email: "a@example.test" }, original)).toBe(true);
    expect(isComplete(fields, original, { ...original, firstName: "Ada" })).toBe(false);
  });

  it("are sent as trimmed texts, lists and ids", () => {
    const values = { firstName: " Ada ", email: " a@example.test", access: { groups: [], roles: [choice("r")] } };

    expect(submittedInput(input, { form: submittedValues(fields, values, empty) })).toEqual({
      id: "42",
      firstName: "Ada",
      emails: ["a@example.test"],
      roleIds: ["r"],
    });
  });

  it("can be used by an action under their own names only", () => {
    expect(() => checkFormReferences({ a: "$form.email", b: ["$form.access.roles"] }, fields)).not.toThrow();
    for (const wrong of ["$form.name", "$form.email.length", "$form.access", "$data.people", "$form"]) {
      expect(() => checkFormReferences({ wrong }, fields)).toThrow();
    }
  });
});

describe("the changes of a record", { meta: { requirement: ["USER-UI-0005"] } }, () => {
  it("are empty when nothing changed", () => {
    expect(changed({})).toEqual({ id: "42" });
  });

  it("hold only the fields that changed, trimmed", () => {
    expect(changed({ firstName: " King " })).toEqual({ id: "42", firstName: "King" });
  });

  it("replace the first item of a list and keep the others", () => {
    expect(changed({ email: "new@example.test" })).toEqual({
      id: "42",
      emails: ["new@example.test", "ada.l@example.test"],
    });

    expect(changed({ email: " " })).toEqual({ id: "42", emails: ["ada.l@example.test"] });
  });

  it("hold a whole list of connected records only when its members changed", () => {
    const { roles } = { roles: [choice("r1")] };

    expect(changed({ access: { groups: [choice("g2"), choice("g1")], roles } })).toEqual({ id: "42" });

    expect(changed({ access: { groups: [choice("g1")], roles: [] } })).toEqual({
      id: "42",
      groupIds: ["g1"],
      roleIds: [],
    });
  });
});

const definition = (key: string, dataType: string) => ({ key, labels: { en: key }, dataType, required: false });

describe("the values that a definition describes", { meta: { requirement: ["TICKET-UI-0004"] } }, () => {
  const kinds = [{ id: "bug", currentTemplate: { id: "v2", fields: [definition("count", "NUMBER")] } }];

  const choosing = [
    { name: "kind", type: "select", label: "Kind", options: { data: { operation: "ticketTypes.list" }, ...texts } },
    { name: "custom", type: "dynamic", label: "", definitions: "$choice.kind.currentTemplate.fields" },
  ].map((field) => formField.parse(field));

  const input = { version: "$choice.kind.currentTemplate.id", customFields: "$form.custom" };

  it("come from the record that another field chose", () => {
    const from = { locale: "en", choices: new Map([["kind", kinds]]) };
    const values = { kind: "bug", custom: { count: "3" } };

    const scope = { form: submittedValues(choosing, values, from), choice: chosenRecords(choosing, values, from) };

    expect(submittedInput(input, scope)).toEqual({ version: "v2", customFields: { count: 3 } });
  });

  it("can only refer to a field that chooses a record", () => {
    expect(() => checkFormReferences(input, choosing)).not.toThrow();
    expect(() => checkFormReferences({ version: "$choice.custom.id" }, choosing)).toThrow();
  });

  it("are sent only when they changed, and are cleared with null", () => {
    const editing = [
      { name: "title", type: "text", label: "Title" },
      { name: "custom", type: "dynamic", label: "", definitions: "$record.fields" },
    ].map((field) => formField.parse(field));

    const record = {
      title: "One",
      custom: { count: 0, note: "old" },
      fields: [definition("count", "NUMBER"), definition("note", "STRING")],
    };

    const from = { record, locale: "en" };
    const original = initialValues(editing, from);
    const patch = { title: "$form.title", customFields: "$form.custom" };

    const save = (edits: object) =>
      submittedInput(
        { id: "42", patch },
        { form: submittedValues(editing, { ...original, ...edits }, from, true) },
        { original: { form: submittedValues(editing, original, from, true) } },
      );

    expect(save({})).toEqual({ id: "42" });

    // oxlint-disable-next-line unicorn/no-null -- null clears the stored value
    expect(save({ custom: { count: "0", note: "" } })).toEqual({ id: "42", patch: { customFields: { note: null } } });
  });
});
