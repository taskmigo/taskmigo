import { describe, expect, it } from "vitest";
import { resolveReferences } from "./references.ts";

const scope = { form: { username: "ada", email: "", access: { groups: ["g"], roles: [] } } };

describe("resolveReferences", () => {
  it("replaces references and keeps other values", () => {
    expect(
      resolveReferences({ name: "$form.username", groups: "$form.access.groups", kind: "USER", price: "$$5" }, scope),
    ).toEqual({ name: "ada", groups: ["g"], kind: "USER", price: "$5" });
  });

  it("leaves out what is empty", () => {
    expect(
      resolveReferences({ emails: ["$form.email"], roles: "$form.access.roles", other: "$form.missing" }, scope),
    ).toEqual({});
  });

  it("does not reach inherited properties", () => {
    expect(resolveReferences("$form.constructor.name", scope)).toBeUndefined();
  });
});
