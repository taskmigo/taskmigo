import { describe, expect, it } from "vitest";
import {
  checkFormReferences,
  formField,
  initialValues,
  isComplete,
  submittedInput,
  submittedValues,
} from "./form-values.ts";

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

const input = {
  id: "42",
  firstName: "$form.firstName",
  emails: "$form.email",
  groupIds: "$form.access.groups",
  roleIds: "$form.access.roles",
};

/** What saving sends when the user changed these values. */
function changed(edits: object) {
  const original = initialValues(fields, ada);

  return submittedInput(
    input,
    submittedValues(fields, { ...original, ...edits }, ada),
    submittedValues(fields, original, ada),
  );
}

describe("the values of a form", () => {
  it("are complete once every required field has more than spaces", () => {
    const values = initialValues(fields);

    expect(isComplete(fields, { ...values, firstName: "  " })).toBe(false);
    expect(isComplete(fields, { ...values, firstName: "Ada" })).toBe(true);
  });

  it("may stay empty when the record never had them", () => {
    const original = initialValues(fields);

    expect(isComplete(fields, { ...original, email: "a@example.test" }, original)).toBe(true);
    expect(isComplete(fields, original, { ...original, firstName: "Ada" })).toBe(false);
  });

  it("are sent as trimmed texts, lists and ids", () => {
    const values = { firstName: " Ada ", email: " a@example.test", access: { groups: [], roles: [choice("r")] } };

    expect(submittedInput(input, submittedValues(fields, values))).toEqual({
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
