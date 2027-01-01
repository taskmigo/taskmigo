import { expect, test } from "vitest";
import { registrationBody, registrationComplete, type RegistrationValues } from "./registration-form.ts";
import { Features } from "../../../../../test/tags";

const values: RegistrationValues = {
  firstName: "Ada",
  lastName: "Lovelace",
  username: " ada ",
  email: " ",
  groups: [],
  roles: [],
};

test("trims names and omits empty optional values", { tags: [Features.People] }, () => {
  expect(registrationBody(values)).toEqual({ username: "ada", firstName: "Ada", lastName: "Lovelace" });
});

test("sends one email and the explicitly chosen Groups and Roles", { tags: [Features.People] }, () => {
  expect(
    registrationBody({ ...values, email: "ada@example.test", groups: [{ id: "g" }], roles: [{ id: "r" }] }),
  ).toEqual({
    username: "ada",
    firstName: "Ada",
    lastName: "Lovelace",
    emails: ["ada@example.test"],
    groupIds: ["g"],
    roleIds: ["r"],
  });
});

test("blank required fields are incomplete", { tags: [Features.People] }, () => {
  expect(registrationComplete(values)).toBe(true);
  expect(registrationComplete({ ...values, lastName: "  " })).toBe(false);
});
