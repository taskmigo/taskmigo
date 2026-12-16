import { expect, test } from "#/sdk";

test.describe("Retention integrity", () => {
  test(
    "rejects repeated deletion and grant changes without resetting retention or recording another audit",
    {
      annotation: [
        { type: "requirement", description: "USER-RETENTION-FR-0002" },
        { type: "requirement", description: "AUDIT-FR-0004" },
      ],
    },
    async ({ taskmigo }) => {
      test.setTimeout(90_000);
      const { api } = taskmigo;
      const username = "retained_" + crypto.randomUUID();
      const usersUrl = new URL("v0/users", api.browserApiBaseUrl).href;
      const auditUrl = new URL("v0/audit/user/logs", api.browserApiBaseUrl).href;
      const configurationUrl = new URL("v0/configuration", api.browserApiBaseUrl).href;
      const headers = { Origin: new URL(api.browserApiBaseUrl).origin, "Content-Type": "application/json" };
      const filterBy = "object.username == " + JSON.stringify(username);

      const id = await test.step("Given a new isolated User and positive retention configuration", async () => {
        await taskmigo.signIn();
        const configuration = await api.request.get(configurationUrl);
        expect(configuration.status()).toBe(200);
        expect((await configuration.json()).data.retention.user).toMatch(/^P[1-9][0-9]*D$/);
        const created = await api.request.post(usersUrl, {
          headers,
          data: { username, firstName: "Retained", lastName: "Fixture" },
        });
        expect(created.status()).toBe(201);
        return (await created.json()).data.id;
      });

      await test.step("When the manager deletes the User", async () => {
        const response = await api.request.delete(usersUrl + "/" + id, { headers });
        expect(response.status()).toBe(200);
      });

      const before = await test.step("Then retention starts and the deletion audit is recorded", async () => {
        const users = await api.request.get(usersUrl, { params: { filterBy } });
        expect(users.status()).toBe(200);
        const { data } = await users.json();
        expect(data).toEqual([
          expect.objectContaining({ id, username, status: "RETAINED", retainedAt: expect.any(String) }),
        ]);
        const audit = await api.request.get(auditUrl, { params: { page: 1, pageSize: 100 } });
        expect(audit.status()).toBe(200);
        const events = (await audit.json()).data.filter((event: { entityId: string }) => event.entityId === id);
        expect(events.map((event: { operation: string }) => event.operation)).toEqual(["DELETE", "CREATE"]);
        expect(events[0].changes).toContainEqual(expect.objectContaining({ field: "status", after: "RETAINED" }));
        return { user: data, events };
      });

      await test.step("When another deletion and direct Statement replacement are attempted", async () => {
        const deleted = await api.request.delete(usersUrl + "/" + id, { headers });
        const updated = await api.request.patch(usersUrl + "/" + id + "/statements", {
          headers,
          data: { statementIds: [] },
        });
        for (const response of [deleted, updated]) {
          expect(response.status()).toBe(404);
          expect(await response.json()).toMatchObject({ success: false, statusCode: 404, data: null });
        }
      });

      await test.step("Then the retained identity and its original audit events remain unchanged", async () => {
        const users = await api.request.get(usersUrl, { params: { filterBy } });
        expect(users.status()).toBe(200);
        expect((await users.json()).data).toEqual(before.user);
        const audit = await api.request.get(auditUrl, { params: { page: 1, pageSize: 100 } });
        expect(audit.status()).toBe(200);
        const events = (await audit.json()).data.filter((event: { entityId: string }) => event.entityId === id);
        expect(events).toEqual(before.events);
      });
    },
  );

  test(
    "rejects invalid retention settings without changing effective configuration",
    { annotation: { type: "requirement", description: "USER-RETENTION-BR-0008" } },
    async ({ taskmigo }) => {
      const { api } = taskmigo;
      const url = new URL("v0/configuration", api.browserApiBaseUrl).href;
      const headers = { Origin: new URL(api.browserApiBaseUrl).origin, "Content-Type": "application/json" };

      const before =
        await test.step("Given an authorized manager and the current retention configuration", async () => {
          await taskmigo.signIn();
          const response = await api.request.get(url);
          expect(response.status()).toBe(200);
          return (await response.json()).data;
        });

      const rejected = await test.step("When invalid durations or unknown settings are submitted", async () => {
        const responses = [];
        for (const data of [
          { retention: { user: "-P1D" } },
          { retention: { user: "PT1H" } },
          { retention: { user: "PT36H" } },
          { retention: { user: "not-a-duration" } },
          { retention: { unknown: true } },
          { unknown: true },
        ]) {
          responses.push(await api.request.patch(url, { headers, data }));
        }
        return responses;
      });

      await test.step("Then every invalid change fails without changing the effective retention", async () => {
        for (const response of rejected) {
          expect(response.status()).toBe(400);
          expect(await response.json()).toMatchObject({
            success: false,
            statusCode: 400,
            error: { code: "DOMAIN_BAD_REQUEST" },
            data: null,
          });
        }
        const response = await api.request.get(url);
        expect(response.status()).toBe(200);
        expect((await response.json()).data).toEqual(before);
      });
    },
  );
});
