import { expect, test } from "vitest";
import { workPath } from "./work-organization.ts";

const id = "11111111-1111-4111-8111-111111111111";
const meta = { requirement: ["WORKSPACE-UI-0010"] };

test("only the address of a work page names another organization", { meta }, () => {
  expect(workPath("/work/tickets/one", id)).toBe(`/work/tickets/one?organization=${id}`);
  expect(workPath("/work/tickets")).toBe("/work/tickets");
  expect(workPath("/overview", id)).toBe("/overview");
  expect(workPath("/system/organizations", id)).toBe("/system/organizations");
});
