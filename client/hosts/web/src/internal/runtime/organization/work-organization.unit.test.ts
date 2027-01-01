import { expect, test } from "vitest";
import { organizationKeyOf, projectKeyOf, routeOf, scopeOf, workPath } from "./work-organization.ts";
import { Features } from "../../../../../../test/tags";

const meta = { requirement: ["WORKSPACE-UI-0010"] };

test("only the address of an organization page names an organization", { tags: [Features.Organizations], meta }, () => {
  expect(workPath("/org/tickets/one", "acme")).toBe("/org/acme/tickets/one");
  expect(workPath("/org/tickets")).toBe("/org/default/tickets");
  expect(workPath("/overview", "acme")).toBe("/overview");
  expect(workPath("/instance/organizations", "acme")).toBe("/instance/organizations");
});

test(
  "the address says whether a page belongs to the instance or to an organization",
  { tags: [Features.Organizations], meta },
  () => {
    expect(scopeOf("/instance/users")).toBe("instance");
    expect(scopeOf("/org/acme/members")).toBe("organization");
    expect(scopeOf("/overview")).toBeUndefined();
    expect(organizationKeyOf("/org/Acme/members")).toBe("acme");
    expect(organizationKeyOf("/instance/users")).toBeUndefined();
    expect(routeOf("/org/acme/members/ada")).toBe("/org/members/ada");
    expect(routeOf("/instance/users")).toBe("/instance/users");
  },
);

test(
  "the address of a project page names its organization and its project",
  { tags: [Features.Organizations], meta },
  () => {
    expect(workPath("/org/~project/members/ada", "acme", "website")).toBe("/org/acme/project/website/members/ada");
    expect(scopeOf("/org/acme/project/website/members")).toBe("project");
    expect(projectKeyOf("/org/acme/project/Website/members")).toBe("website");
    expect(routeOf("/org/acme/project/website/members/ada")).toBe("/org/~project/members/ada");
  },
);

test("an organization whose key is project is one like any other", { tags: [Features.Organizations], meta }, () => {
  expect(scopeOf("/org/project/tickets")).toBe("organization");
  expect(organizationKeyOf("/org/project/tickets")).toBe("project");
  expect(projectKeyOf("/org/project/tickets")).toBeUndefined();
  expect(routeOf("/org/project/tickets")).toBe("/org/tickets");
  expect(routeOf("/org/project/project/website/members")).toBe("/org/~project/members");
});
