import { describe, expect, it } from "vitest";
import { conditionValues, runInput } from "./condition-values.ts";
import { Features } from "../../../../../../test/tags";

const meta = { requirement: ["AUTHORIZATION-UI-0003"] };
const admin = { id: "0198b1c2-0000-7000-8000-000000000001", username: "admin" };
const system = "0198b1c2-0000-7000-8000-000000000002";

const run = (object: string) => ({
  source: `{"user": "admin", "request": "PATCH /api/v0/tickets/t-1"${object}}`,
  result: { problems: [], principal: admin, objectEvaluated: true, statements: [] },
});

const values = (policy: string, object = "") =>
  conditionValues(policy, runInput(run(object))).map(({ reference, value, userId }) => [reference, value, userId]);

describe("Values of a condition", { tags: [Features.Access], meta }, () => {
  it("gives both sides of a comparison, and tells which values are Users", () => {
    expect(values("object.createdBy == principal.id", `, "object": {"createdBy": "${system}"}`)).toEqual([
      ["object.createdBy", system, system],
      ["principal.id", admin.id, admin.id],
    ]);
  });

  it("lists each reference once, with the attributes that have no value", () => {
    expect(
      values(
        'object.score > 2 && (object.score < 9 || contains(object.tags, "a.b")) && object.dueDate == null && object.flag',
        ', "object": {"score": 5, "tags": ["api"], "dueDate": null, "flag": false}',
      ),
    ).toEqual([
      ["object.score", "5", undefined],
      ["object.tags", '["api"]', undefined],
      ["object.dueDate", undefined, undefined],
      ["object.flag", "false", undefined],
    ]);
  });

  it("reads the request, and leaves out what this run did not have", () => {
    expect(
      values('return request.method == "PATCH" && request.path != "/" && principal.username == "a" && object.title;'),
    ).toEqual([
      ["request.method", "PATCH", undefined],
      ["request.path", "/api/v0/tickets/t-1", undefined],
      ["principal.username", "admin", undefined],
    ]);
  });

  it("reads the lists that the request sends", { meta: { testcase: ["ACCESS-TC-0066:eSxBIXqx"] } }, () => {
    const policy = 'return "a" in rolesOfRoles(request.body.roleIds) || "a" in rolesOfGroups(request.body.groupIds);';

    expect(values(policy, ', "body": {"roleIds": ["r-1"]}')).toEqual([
      ["request.body.roleIds", '["r-1"]', undefined],
      ["request.body.groupIds", undefined, undefined],
    ]);

    expect(values(policy)).toEqual([]);
  });

  it("has nothing to show for a condition without references", () => {
    expect(values("true")).toEqual([]);
  });
});
