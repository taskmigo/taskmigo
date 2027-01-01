import { expect, test } from "vitest";
import { creationBody, emptyValues, updateBody, valuesComplete } from "./access-resource-form.ts";
import { Features } from "../../../../../../test/tags";

const entry = (id: string) => ({ id, code: id, displayName: id });

const original = {
  ...emptyValues,
  displayName: "Engineering",
  code: "ENGINEERING",
  description: "Builds",
  groups: [entry("g1"), entry("g2")],
  roles: [entry("r1")],
};

const unchanged = { profile: {}, groupIds: {}, roleIds: {}, statementIds: {} };
const meta = { requirement: ["GROUP-UI-0002", "AUTHORIZATION-UI-0002"] };

test("a name and a code are required", { tags: [Features.Access, Features.People], meta }, () => {
  expect(valuesComplete({ ...emptyValues, displayName: "Engineering", code: " " })).toBe(false);
  expect(valuesComplete({ ...emptyValues, displayName: " ", code: "ENGINEERING" })).toBe(false);
  expect(valuesComplete(original)).toBe(true);
});

test(
  "creation sends trimmed values and leaves out what is empty",
  { tags: [Features.Access, Features.People], meta },
  () => {
    expect(creationBody({ ...emptyValues, displayName: " QA ", code: " qa ", statements: [entry("s1")] })).toEqual({
      ...unchanged,
      profile: { code: "qa", displayName: "QA" },
      statementIds: { statementIds: ["s1"] },
    });
  },
);

test(
  "an update sends only what changed, and an empty description to clear it",
  { tags: [Features.Access, Features.People], meta },
  () => {
    expect(updateBody(original, { ...original, groups: original.groups.toReversed() })).toEqual(unchanged);

    expect(updateBody(original, { ...original, displayName: " Platform ", description: " ", roles: [] })).toEqual({
      ...unchanged,
      profile: { displayName: "Platform", description: "" },
      roleIds: { roleIds: [] },
    });
  },
);
