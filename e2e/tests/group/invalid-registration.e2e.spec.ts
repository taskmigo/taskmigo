import { accepted, expect, refusal, test, uniqueKey } from "#/sdk";

test.describe("Group registration integrity", () => {
  test(
    "rejects duplicate codes and unknown relationships without changing the existing hierarchy",
    { annotation: { type: "requirement", description: "GROUP-BR-0001" } },
    async ({ taskmigo }) => {
      const { api } = taskmigo;
      const prefix = uniqueKey("group");
      const childCode = prefix + "_child";
      const parentCode = prefix + "_parent";
      const invalidCode = prefix + "_invalid";
      const params = { filterBy: "contains(object.code, " + JSON.stringify(prefix) + ")", sortBy: "code" };

      const fixture = await test.step("Given an isolated parent and child Group hierarchy", async () => {
        await taskmigo.signIn();
        const child = await api.post<{ id: string }>("groups", { code: childCode, displayName: childCode });
        const parent = await api.post<{ id: string }>("groups", {
          code: parentCode,
          displayName: parentCode,
          groupIds: [child.id],
        });
        const baseline = await api.get("groups", params);
        expect(baseline).toEqual([
          expect.objectContaining({ id: child.id, code: childCode, children: [] }),
          expect.objectContaining({
            id: parent.id,
            code: parentCode,
            children: [expect.objectContaining({ id: child.id, code: childCode })],
          }),
        ]);

        return { childId: child.id, baseline };
      });

      const rejected = await test.step("When invalid or conflicting Group registrations are submitted", async () => {
        const requests = [
          { code: parentCode, groupIds: [], status: 409 },
          { code: invalidCode, groupIds: [fixture.childId, crypto.randomUUID()], status: 400 },
          { code: invalidCode, groupIds: [fixture.childId], roleIds: [crypto.randomUUID()], status: 400 },
        ];

        return Array.fromAsync(requests, async ({ status, ...data }) => ({
          status,
          answer: await api.send("POST", "groups", { data: { displayName: data.code, ...data } }),
        }));
      });

      await test.step("Then every invalid registration fails and the original hierarchy is unchanged", async () => {
        for (const { status, answer } of rejected) {
          expect(answer).toMatchObject(refusal(status));
        }
        const after = await api.send("GET", "groups", { params });
        expect(accepted(after)).toEqual(fixture.baseline);
        expect(after.body.meta.pagination.offset.totalItems).toBe(2);
      });
    },
  );
});
