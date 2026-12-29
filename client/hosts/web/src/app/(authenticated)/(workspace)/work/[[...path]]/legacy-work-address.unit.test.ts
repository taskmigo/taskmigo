import { defaultOrganizationId, type Organization } from "@taskmigo/protocol";
import { expect, test } from "vitest";
import { legacyWorkAddress } from "./legacy-work-address.ts";

const meta = { requirement: ["WORKSPACE-UI-0010"] };
const id = "11111111-1111-4111-8111-111111111111";
const available: Organization[] = [{ id, key: "acme", name: "Acme", status: "ACTIVE" }];

test("a former address leads to the one that names its organization by key", { meta }, () => {
  expect(legacyWorkAddress("/work/tickets/one", `organization=${id}&tab=history`, available)).toBe(
    "/org/acme/tickets/one?tab=history",
  );

  expect(legacyWorkAddress("/work/access/people/ada", `organization=${id}`, available)).toBe("/org/acme/members/ada");

  expect(legacyWorkAddress("/work/access/rules/new", `organization=${id}`, available)).toBe(
    "/org/acme/access-rules/new",
  );

  expect(legacyWorkAddress("/work/access/groups", "")).toBe("/org/default/groups");

  expect(legacyWorkAddress("/work/tickets", `organization=${defaultOrganizationId}`)).toBe("/org/default/tickets");
});

test("a former address of an unknown organization never leads to another one", { meta }, () => {
  expect(legacyWorkAddress("/work/tickets", `organization=${id}`)).toBeUndefined();
  expect(legacyWorkAddress("/work/tickets", `organization=${id}`, [])).toBe("/org/_/tickets");
});
