import { expect, test } from "vitest";
import { updateBody, type PersonOriginal } from "./person-update.ts";
import { Features } from "../../../../../test/tags";

const original: PersonOriginal = {
  firstName: "Ada",
  lastName: "Lovelace",
  email: "ada@example.test",
  emails: ["ada@example.test", "ada.l@example.test"],
  groups: [{ id: "g1" }, { id: "g2" }],
  roles: [{ id: "r1" }],
};

const meta = { requirement: ["USER-UI-0005"] };

test("sends nothing when nothing changed", { tags: [Features.People], meta }, () => {
  expect(updateBody(original, original)).toEqual({});
});

test("sends only the fields that changed, trimmed", { tags: [Features.People], meta }, () => {
  expect(updateBody(original, { ...original, lastName: " King " })).toEqual({ lastName: "King" });
});

test("replaces the first email and keeps the others", { tags: [Features.People], meta }, () => {
  expect(updateBody(original, { ...original, email: "new@example.test" })).toEqual({
    emails: ["new@example.test", "ada.l@example.test"],
  });

  expect(updateBody(original, { ...original, email: " " })).toEqual({ emails: ["ada.l@example.test"] });
});

test("sends a whole assignment list only when its members changed", { tags: [Features.People], meta }, () => {
  expect(updateBody(original, { ...original, groups: [{ id: "g2" }, { id: "g1" }] })).toEqual({});

  expect(updateBody(original, { ...original, groups: [{ id: "g1" }], roles: [] })).toEqual({
    groupIds: ["g1"],
    roleIds: [],
  });
});
