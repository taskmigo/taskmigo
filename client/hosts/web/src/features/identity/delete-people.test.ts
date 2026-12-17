import { expect, test } from "vitest";
import { deletePeople } from "./delete-people.ts";

test("a denied or thrown deletion does not stop the remaining Users", async () => {
  const attempted: string[] = [];

  const report = await deletePeople(["a", "b", "c", "d"], async (id) => {
    attempted.push(id);
    if (id === "b") {
      return { ok: false, status: 403 };
    }
    if (id === "c") {
      throw new Error("session expired");
    }

    return { ok: true };
  });

  expect(attempted).toEqual(["a", "b", "c", "d"]);
  expect(report).toEqual({ deleted: ["a", "d"], failed: [{ id: "b", status: 403 }, { id: "c" }] });
});

test("an empty selection sends nothing", async () => {
  await expect(deletePeople([], () => Promise.reject(new Error("unexpected")))).resolves.toEqual({
    deleted: [],
    failed: [],
  });
});
