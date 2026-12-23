import { expect, test } from "#/sdk";

test.describe("Invalid registration", () => {
  test(
    "rejects unknown initial assignments without creating a User or a successful audit",
    {
      // The scenario counts all audit events, so nothing else may record one meanwhile.
      lock: "-exclusive-",
      annotation: { type: "requirement", description: "USER-AC-0001" },
    },
    async ({ taskmigo }) => {
      test.setTimeout(90_000);
      const { api } = taskmigo;
      const username = "invalid_" + crypto.randomUUID();
      const usersUrl = new URL("v0/users", api.browserApiBaseUrl).href;
      const auditUrl = new URL("v0/audit/user/logs", api.browserApiBaseUrl).href;
      const headers = { Origin: new URL(api.browserApiBaseUrl).origin, "Content-Type": "application/json" };
      const filterBy = "object.username == " + JSON.stringify(username);

      const before = await test.step("Given an authorized manager and an unused username", async () => {
        await taskmigo.signIn();
        const users = await api.request.get(usersUrl, { params: { filterBy } });
        expect(users.status()).toBe(200);
        expect((await users.json()).data).toEqual([]);
        const audit = await api.request.get(auditUrl, { params: { page: 1, pageSize: 1 } });
        expect(audit.status()).toBe(200);
        return (await audit.json()).meta.pagination.offset.totalItems;
      });

      const rejected = await test.step("When registration references an unknown Role or Group", async () => {
        const responses = [];
        for (const assignment of [{ roleIds: [crypto.randomUUID()] }, { groupIds: [crypto.randomUUID()] }]) {
          responses.push(
            await api.request.post(usersUrl, {
              headers,
              data: { username, firstName: "Invalid", lastName: "Assignment", ...assignment },
            }),
          );
        }
        return responses;
      });

      await test.step("Then neither registration creates a User or a successful audit", async () => {
        for (const response of rejected) {
          expect(response.status()).toBe(400);
          expect(await response.json()).toMatchObject({ success: false, statusCode: 400, data: null });
        }
        const users = await api.request.get(usersUrl, { params: { filterBy } });
        expect(users.status()).toBe(200);
        expect((await users.json()).data).toEqual([]);
        const audit = await api.request.get(auditUrl, { params: { page: 1, pageSize: 1 } });
        expect(audit.status()).toBe(200);
        expect((await audit.json()).meta.pagination.offset.totalItems).toBe(before);
      });
    },
  );
});
