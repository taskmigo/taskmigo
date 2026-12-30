import { expect, test, type Created, type TicketDetail } from "#/sdk";
import { ana } from "#/fixtures/people.ts";
import { repairs } from "#/fixtures/tickets.ts";

const params = { page: 1, pageSize: 1 };
const success = { success: true, message: { code: expect.any(String), text: expect.any(String) }, error: null };
const execution = {
  startedAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/),
  duration: expect.any(Number),
};

test.describe("Browser API access", { tag: ["@feature/authentication", "@feature/platform"] }, () => {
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
    const user = taskmigo.data.values(ana).users.ana;
    const id = await test.step("Given an authenticated browser session", async () => {
      await taskmigo.signIn();
      const created = await taskmigo.api.send<Created>("POST", "users", { data: user });
      expect(created.status).toBe(201);
      expect(created.body).toEqual({
        ...success,
        statusCode: 201,
        meta: { execution },
        data: { id: expect.stringMatching(/^[0-9a-f-]{36}$/) },
      });

      return created.body.data.id;
    });

    const response = await test.step("When the visitor requests the protected user list", async () =>
      taskmigo.api.send("GET", "users", {
        params: { ...params, filterBy: `object.username == "${user.username}"` },
      }));

    await test.step("Then the protected request succeeds", async () => {
      expect(response.status).toBe(200);
      // The BFF adds, drops and renames nothing.
      expect(response.body).toEqual({
        ...success,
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
    "accepts changes only from the application origin",
    {
      tag: "@smoke",
      annotation: [
        { type: "requirement", description: "AUTHENTICATION-FR-0001" },
        { type: "testcase", description: "WORKSPACE-TC-0015:vIqHssBG" },
      ],
    },
    async ({ taskmigo }) => {
      const { api, data } = taskmigo;
      const { path, before } = await test.step("Given a signed-in editor and a stored Ticket", async () => {
        await taskmigo.signIn();
        const { id } = (await data.load(repairs)).tickets.projector;
        const path = `tickets/${id}`;

        return { path, before: await api.get<TicketDetail>(path) };
      });

      const change = { title: before.ticket.title + " (changed)", status: "Closed" };
      const rejected = await test.step("When a valid change arrives without an origin or from another one", async () =>
        Array.fromAsync([null, "null", "https://attacker.example"], (origin) =>
          api.send("PATCH", path, { origin, data: change }),
        ));

      await test.step("Then every request is forbidden and the Ticket is unchanged", async () => {
        for (const { status, headers, body } of rejected) {
          expect(status).toBe(403);
          expect(body).toEqual({ error: "Cross-origin browser API request rejected" });
          expect(headers["cache-control"]).toBe("private, no-store");
        }
        expect(await api.get(path)).toEqual(before);
      });

      await test.step("When the same change arrives from the application origin", async () => {
        await api.patch(path, change);
      });

      await test.step("Then the change is stored", async () => {
        expect((await api.get<TicketDetail>(path)).ticket).toMatchObject(change);
      });
    },
  );
});
