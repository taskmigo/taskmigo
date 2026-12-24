import { describe, expect, it } from "vitest";
import { checkFormReferences, initialValues, isComplete, submittedValues, type FormField } from "./form-values.ts";

const fields: FormField[] = [
  { name: "username", type: "text", label: "Username", required: true },
  { name: "email", type: "email", label: "Email", required: false },
  { name: "access", type: "access" },
];

const role = { id: "r", code: "developer", displayName: "Developer" };

describe("the values of a form", () => {
  it("are complete once every required field has more than spaces", () => {
    const values = initialValues(fields);

    expect(isComplete(fields, { ...values, username: "  " })).toBe(false);
    expect(isComplete(fields, { ...values, username: "ada" })).toBe(true);
  });

  it("are sent as trimmed texts and ids", () => {
    expect(submittedValues({ username: " ada ", email: "", access: { groups: [], roles: [role] } })).toEqual({
      username: "ada",
      email: "",
      access: { groups: [], roles: ["r"] },
    });
  });

  it("can be used by an action under their own names only", () => {
    expect(() => checkFormReferences({ a: "$form.username", b: ["$form.access.roles"] }, fields)).not.toThrow();
    for (const wrong of ["$form.name", "$form.username.length", "$form.access", "$data.people", "$form"]) {
      expect(() => checkFormReferences({ wrong }, fields)).toThrow();
    }
  });
});
