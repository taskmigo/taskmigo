import { accepted, expect, refusal, test, unknownId } from "#/sdk";
import { groups, newGroup } from "#/fixtures/people.ts";

test.describe("Group registration integrity", () => {
  test(
    "rejects duplicate codes and unknown relationships without changing the existing hierarchy",
    { annotation: { type: "requirement", description: "GROUP-BR-0001" } },
    async ({ taskmigo }) => {
      const { api, data } = taskmigo;
      const { warehouse } = data.values(newGroup).groups;

      const { company, office, params, baseline } =
        await test.step("Given an isolated parent and child Group hierarchy", async () => {
          await taskmigo.signIn();
          const { company, office } = (await data.load(groups)).groups;
          const codes = [company, office, warehouse].map(({ code }) => `object.code == "${code}"`);
          const params = { filterBy: codes.join(" || "), sortBy: "code" };
          await api.patch(`groups/${company.id}`, { groupIds: [office.id] });
          const baseline = await api.get("groups", params);
          expect(baseline).toEqual([
            expect.objectContaining({
              id: company.id,
              code: company.code,
              children: [expect.objectContaining({ id: office.id, code: office.code })],
            }),
            expect.objectContaining({ id: office.id, code: office.code, children: [] }),
          ]);

          return { company, office, params, baseline };
        });

      const rejected = await test.step("When invalid or conflicting Group registrations are submitted", async () => {
        const { code, displayName } = company;
        const requests = [
          { code, displayName, groupIds: [], status: 409 },
          { ...warehouse, groupIds: [office.id, unknownId], status: 400 },
          { ...warehouse, groupIds: [office.id], roleIds: [unknownId], status: 400 },
        ];

        return Array.fromAsync(requests, async ({ status, ...group }) => ({
          status,
          answer: await api.send("POST", "groups", { data: group }),
        }));
      });

      await test.step("Then every invalid registration fails and the original hierarchy is unchanged", async () => {
        for (const { status, answer } of rejected) {
          expect(answer).toMatchObject(refusal(status));
        }
        const after = await api.send("GET", "groups", { params });
        expect(accepted(after)).toEqual(baseline);
        expect(after.body.meta.pagination.offset.totalItems).toBe(2);
      });
    },
  );
});
