import { expect, test } from "vitest";
import { refused } from "./acl-log-fixtures.ts";
import { conditionInput, cookiePairs, placed } from "./acl-log-input.ts";
import { Features } from "../../../../../../test/tags";

const meta = { requirement: ["AUTHORIZATION-FR-0015"] };

test("shows what conditions read, and no object when the request had none", { tags: [Features.Access], meta }, () => {
  const principal = { id: refused.entry.actorId, username: "linh.tran" };
  const request = { method: "PATCH", path: "/api/v0/tickets/t-42" };

  expect(conditionInput(refused)).toEqual({ principal, request, object: { severity: "critical" } });

  expect(conditionInput({ ...refused, object: { state: "MISSING", values: {} } })).toEqual({
    principal,
    request,
    object: undefined,
  });
});

test("splits a Cookie header, keeping an equals sign inside a value", { tags: [Features.Access], meta }, () => {
  expect(cookiePairs("theme=dark; token=a=b; flag")).toEqual([
    { name: "theme", value: "dark" },
    { name: "token", value: "a=b" },
    { name: "flag", value: "" },
  ]);

  expect(cookiePairs("")).toEqual([]);
});

test("a header that is sent twice stays two rows", { tags: [Features.Access], meta }, () => {
  const header = { name: "accept", value: "text/html" };

  expect(placed([header, header], ({ name }) => name).map(({ start }) => start)).toEqual([0, 6]);
});
