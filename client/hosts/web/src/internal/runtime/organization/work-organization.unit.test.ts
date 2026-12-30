// @module-tag feature/organizations

import { expect, test } from "vitest";
import { organizationKeyOf, routeOf, scopeOf, workPath } from "./work-organization.ts";

const meta = { requirement: ["WORKSPACE-UI-0010"] };

test("only the address of an organization page names an organization", { meta }, () => {
  expect(workPath("/org/tickets/one", "acme")).toBe("/org/acme/tickets/one");
  expect(workPath("/org/tickets")).toBe("/org/default/tickets");
  expect(workPath("/overview", "acme")).toBe("/overview");
  expect(workPath("/instance/organizations", "acme")).toBe("/instance/organizations");
});

test("the address says whether a page belongs to the instance or to an organization", { meta }, () => {
  expect(scopeOf("/instance/users")).toBe("instance");
  expect(scopeOf("/org/acme/members")).toBe("organization");
  expect(scopeOf("/overview")).toBeUndefined();
  expect(organizationKeyOf("/org/Acme/members")).toBe("acme");
  expect(organizationKeyOf("/instance/users")).toBeUndefined();
  expect(routeOf("/org/acme/members/ada")).toBe("/org/members/ada");
  expect(routeOf("/instance/users")).toBe("/instance/users");
});
