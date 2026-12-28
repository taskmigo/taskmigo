import { expect, test, uniqueKey } from "#/sdk";

const params = { page: 1, pageSize: 1 };
const accepted = { success: true, message: { code: expect.any(String), text: expect.any(String) }, error: null };
const execution = {
  startedAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/),
  duration: expect.any(Number),
};

test.describe("Browser API access", () => {
  test("requires an authenticated browser session", async ({ taskmigo }) => {
    await test.step("Given an unauthenticated visitor", async () => {
      expect(await taskmigo.web.account.sessionCookie()).toBeUndefined();
    });

    const response = await test.step("When the visitor requests the protected API", async () =>
      taskmigo.api.send("GET", "users", { params }));

    await test.step("Then authentication is required", async () => {
      expect(response.status).toBe(401);
      expect(response.body).toEqual({ error: "Authentication required" });
    });
  });

  test("forwards an authenticated browser request to the protected API", async ({ taskmigo }) => {
    const username = uniqueKey("forwarded");
    const user = { username, firstName: "Forwarded", lastName: "Person", emails: [username + "@example.com"] };
    const id = await test.step("Given an authenticated browser session", async () => {
      await taskmigo.signIn();
      const created = await taskmigo.api.send<{ id: string }>("POST", "users", { data: user });
      expect(created.status).toBe(201);
      expect(created.body).toEqual({
        ...accepted,
        statusCode: 201,
        meta: { execution },
        data: { id: expect.stringMatching(/^[0-9a-f-]{36}$/) },
      });

      return created.body.data.id;
    });

    const response = await test.step("When the visitor requests the protected user list", async () =>
      taskmigo.api.send("GET", "users", {
        params: { ...params, filterBy: "object.username == " + JSON.stringify(username) },
      }));

    await test.step("Then the protected request succeeds", async () => {
      expect(response.status).toBe(200);
      // The BFF adds, drops and renames nothing.
      expect(response.body).toEqual({
        ...accepted,
        statusCode: 200,
        meta: {
          execution,
          pagination: { type: "offset", offset: { currentPage: 1, pageSize: 1, totalItems: 1, totalPages: 1 } },
        },
        data: [{ ...user, id, displayName: expect.any(String), status: "ACTIVE", retainedAt: null }],
      });
    });
  });

  test(
    "rejects cross-origin mutations with the authenticated browser cookie jar",
    { annotation: [{ type: "testcase", description: "WORKSPACE-TC-0015:vIqHssBG" }] },
    async ({ taskmigo }) => {
      await test.step("Given an authenticated browser session with access to the API", async () => {
        await taskmigo.signIn();

        await taskmigo.api.get("users", params);
      });

      const response = await test.step("When a cross-origin mutation is submitted", async () =>
        taskmigo.api.send("POST", "users", { origin: "https://attacker.example", data: {} }));

      await test.step("Then the cross-origin mutation is forbidden", async () => {
        expect(response.status).toBe(403);
        expect(response.body).toEqual({ error: "Cross-origin browser API request rejected" });
      });
    },
  );
});
