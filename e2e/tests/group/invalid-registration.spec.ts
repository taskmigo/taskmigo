import { expect, test } from "#/sdk";

test.describe("Group registration integrity", () => {
  test(
    "rejects duplicate codes and unknown relationships without changing the existing hierarchy",
    { annotation: { type: "requirement", description: "GROUP-BR-0001" } },
    async ({ taskmigo }) => {
      test.setTimeout(90_000);
      const { api } = taskmigo;
      const prefix = "group_" + crypto.randomUUID().replaceAll("-", "_");
      const childCode = prefix + "_child";
      const parentCode = prefix + "_parent";
      const invalidCode = prefix + "_invalid";
      const groupsUrl = new URL("v0/groups", api.browserApiBaseUrl).href;
      const headers = { Origin: new URL(api.browserApiBaseUrl).origin, "Content-Type": "application/json" };
      const params = { filterBy: "contains(object.code, " + JSON.stringify(prefix) + ")", sortBy: "code" };

      const fixture = await test.step("Given an isolated parent and child Group hierarchy", async () => {
        await taskmigo.signIn();
        const child = await api.request.post(groupsUrl, {
          headers,
          data: { code: childCode, displayName: childCode },
        });
        expect(child.status()).toBe(201);
        const { data: childData } = await child.json();
        const parent = await api.request.post(groupsUrl, {
          headers,
          data: { code: parentCode, displayName: parentCode, groupIds: [childData.id] },
        });
        expect(parent.status()).toBe(201);
        const { data: parentData } = await parent.json();
        const baseline = await api.request.get(groupsUrl, { params });
        expect(baseline.status()).toBe(200);
        const { data } = await baseline.json();
        expect(data).toEqual([
          expect.objectContaining({ id: childData.id, code: childCode, children: [] }),
          expect.objectContaining({
            id: parentData.id,
            code: parentCode,
            children: [expect.objectContaining({ id: childData.id, code: childCode })],
          }),
        ]);
        return { childId: childData.id, baseline: data };
      });

      const rejected = await test.step("When invalid or conflicting Group registrations are submitted", async () => {
        const requests = [
          { code: parentCode, groupIds: [], status: 409 },
          { code: invalidCode, groupIds: [fixture.childId, crypto.randomUUID()], status: 400 },
          { code: invalidCode, groupIds: [fixture.childId], roleIds: [crypto.randomUUID()], status: 400 },
        ];
        const responses = [];
        for (const { status, ...data } of requests) {
          const response = await api.request.post(groupsUrl, {
            headers,
            data: { displayName: data.code, ...data },
          });
          responses.push({ status, response });
        }
        return responses;
      });

      await test.step("Then every invalid registration fails and the original hierarchy is unchanged", async () => {
        for (const { status, response } of rejected) {
          expect(response.status()).toBe(status);
          expect(await response.json()).toMatchObject({ success: false, statusCode: status, data: null });
        }
        const after = await api.request.get(groupsUrl, { params });
        expect(after.status()).toBe(200);
        const { data, meta } = await after.json();
        expect(data).toEqual(fixture.baseline);
        expect(meta.pagination.offset.totalItems).toBe(2);
      });
    },
  );
});
