import { expect, test } from "vitest";

import { editRolePath, groupPath, matchesRoute, routes, ticketPath, ticketTypePath } from "./routes";
import { signInPath } from "#/internal/shared/auth-navigation.ts";

test("builds canonical resource paths with encoded identifiers", () => {
  expect(ticketPath("a/b")).toBe("/work/tickets/a%2Fb");
  expect(ticketTypePath("a/b")).toBe("/work/ticket-types/a%2Fb");
  expect(groupPath("a/b")).toBe("/team/groups/a%2Fb");
  expect(editRolePath("a/b")).toBe("/access/roles/a%2Fb/edit");
  expect(matchesRoute(ticketPath("example"), routes.tickets)).toBe(true);
  expect(matchesRoute("/work/tickets-old", routes.tickets)).toBe(false);
});

test("preserves a deep link and query in the authentication return target", () => {
  const target = "/work/tickets?search=a%20b&status=open";
  expect(new URL(signInPath(target), "https://app.example").searchParams.get("returnTo")).toBe(target);
  expect(new URL(signInPath(), "https://app.example").searchParams.get("returnTo")).toBe(routes.overview);
});
