import { expect, test } from "vitest";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";
import { deletePeople } from "./delete-people.ts";

test("a denied or thrown deletion does not stop the remaining Users", async () => {
  const attempted: string[] = [];
  const denied = new SdkRequestError(403);
  const expired = new Error("session expired");

  const report = await deletePeople(["a", "b", "c", "d"], async (id) => {
    attempted.push(id);
    if (id === "b") {
      throw denied;
    }
    if (id === "c") {
      throw expired;
    }
  });

  expect(attempted).toEqual(["a", "b", "c", "d"]);

  expect(report).toEqual({
    deleted: ["a", "d"],
    failed: [
      { id: "b", error: denied },
      { id: "c", error: expired },
    ],
  });
});

test("an empty selection sends nothing", async () => {
  await expect(deletePeople([], () => Promise.reject(new Error("unexpected")))).resolves.toEqual({
    deleted: [],
    failed: [],
  });
});
