import { expect, test } from "vitest";

import { matchesRoute, routes, signInPath, workItemPath, workTypePath } from "./routes";

test("builds canonical resource paths with encoded identifiers", () => {
  expect(workItemPath("a/b")).toBe("/work/items/a%2Fb");
  expect(workTypePath("a/b")).toBe("/work/types/a%2Fb");
  expect(matchesRoute(workItemPath("example"), routes.workItems)).toBe(true);
  expect(matchesRoute("/work/items-old", routes.workItems)).toBe(false);
});

test("preserves a deep link and query in the authentication return target", () => {
  const target = "/work/items?search=a%20b&status=open";
  expect(new URL(signInPath(target), "https://app.example").searchParams.get("returnTo")).toBe(target);
  expect(new URL(signInPath(), "https://app.example").searchParams.get("returnTo")).toBe(routes.overview);
});
