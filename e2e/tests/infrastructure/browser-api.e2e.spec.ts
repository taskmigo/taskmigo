import { expect, test } from "#/sdk";

const usersUrl = (browserApiBaseUrl: string): string => new URL("v0/users?page=1&pageSize=1", browserApiBaseUrl).href;

test.describe("Browser API access", () => {
  test("requires an authenticated browser session", async ({ taskmigo }) => {
    await test.step("Given an unauthenticated visitor", async () => {
      expect(await taskmigo.web.account.sessionCookie()).toBeUndefined();
    });

    const response = await test.step("When the visitor requests the protected API", async () =>
      taskmigo.api.request.get(usersUrl(taskmigo.api.browserApiBaseUrl), {
        headers: { Accept: "application/json" },
      }));

    await test.step("Then authentication is required", async () => {
      expect(response.status()).toBe(401);
      await expect(response.json()).resolves.toEqual({ error: "Authentication required" });
    });
  });

  test("forwards an authenticated browser request to the protected API", async ({ taskmigo }) => {
    await test.step("Given an authenticated browser session", async () => {
      await taskmigo.signIn();
    });

    const response = await test.step("When the visitor requests the protected user list", async () =>
      taskmigo.api.v0.users.list({ page: 1, pageSize: 1 }));

    await test.step("Then the protected request succeeds", async () => {
      expect(response.statusCode).toBe(200);
    });
  });

  test(
    "rejects cross-origin mutations with the authenticated browser cookie jar",
    { annotation: [{ type: "testcase", description: "WORKSPACE-TC-0015:vIqHssBG" }] },
    async ({ taskmigo }) => {
      await test.step("Given an authenticated browser session with access to the API", async () => {
        await taskmigo.signIn();

        const authenticated = await taskmigo.api.request.get(usersUrl(taskmigo.api.browserApiBaseUrl), {
          headers: { Accept: "application/json" },
        });
        expect(authenticated.status()).toBe(200);
      });

      const response = await test.step("When a cross-origin mutation is submitted", async () =>
        taskmigo.api.request.post(new URL("v0/users", taskmigo.api.browserApiBaseUrl).href, {
          headers: {
            Origin: "https://attacker.example",
            "Content-Type": "application/json",
          },
          data: {},
        }));

      await test.step("Then the cross-origin mutation is forbidden", async () => {
        expect(response.status()).toBe(403);
        await expect(response.json()).resolves.toEqual({ error: "Cross-origin browser API request rejected" });
      });
    },
  );
});
