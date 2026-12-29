import { expect, test } from "#/sdk";

test.describe("Session loss during editing", () => {
  test(
    "rejects a Ticket mutation from a second tab after the user signs out",
    { annotation: { type: "requirement", description: "AUTHENTICATION-FR-0001" } },
    async ({ taskmigo }) => {
      test.setTimeout(90_000);
      const { page, api, context } = taskmigo;
      const key = "session_" + crypto.randomUUID().replaceAll("-", "_");
      const title = "Session edit " + key;
      const typesUrl = new URL("v0/ticket-types", api.browserApiBaseUrl).href;
      const ticketsUrl = new URL("v0/tickets", api.browserApiBaseUrl).href;
      const headers = { Origin: new URL(api.browserApiBaseUrl).origin, "Content-Type": "application/json" };
      const other = await context.newPage();

      try {
        const fixture = await test.step("Given a signed-in editor has opened a Ticket in a second tab", async () => {
          await taskmigo.web.signIn();
          const createdType = await api.request.post(typesUrl, { headers, data: { key, name: key, fields: [] } });
          expect(createdType.status()).toBe(201);
          const { data: type } = await createdType.json();
          const created = await api.request.post(ticketsUrl, {
            headers,
            data: { ticketTypeId: type.id, expectedTemplateVersionId: type.currentTemplate.id, title, status: "Open" },
          });
          expect(created.status()).toBe(201);
          const { data: ticket } = await created.json();
          const url = ticketsUrl + "/" + ticket.id;
          const read = await api.request.get(url);
          expect(read.status()).toBe(200);
          const { data: before } = await read.json();
          expect(before.ticket).toMatchObject({ id: ticket.id, title, status: "Open" });

          await other.goto(new URL("/work/tickets/" + ticket.id, ticketsUrl).href);
          await expect(other.getByRole("heading", { name: title, exact: true })).toBeVisible();
          await other.getByRole("button", { name: "Edit ticket" }).click();
          await other.getByLabel("Title", { exact: true }).fill("Must not persist");
          // A page read that is answered after the sign-out sends the tab to sign in, so let the page finish loading.
          await other.waitForLoadState("networkidle");
          return { url, before };
        });

        await test.step("When the user signs out in the first tab", async () => {
          await taskmigo.web.account.signOut();
        });

        const rejected = await test.step("And the stale tab attempts a same-origin mutation", async () =>
          other.evaluate(async (url) => {
            const response = await fetch(url, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ title: "Must not persist" }),
            });
            return { status: response.status, body: await response.json() };
          }, fixture.url));

        await test.step("Then the mutation is refused and no Ticket data is disclosed", async () => {
          expect(rejected).toEqual({ status: 401, body: { error: "Authentication required" } });
          const read = await api.request.get(fixture.url);
          expect(read.status()).toBe(401);
          expect(await read.json()).toEqual({ error: "Authentication required" });
        });

        await test.step("When the user starts a new authenticated session", async () => {
          await other.close();
          await context.clearCookies();
          await taskmigo.web.signIn();
        });

        await test.step("Then the persisted Ticket is identical to its state before sign-out", async () => {
          const read = await api.request.get(fixture.url);
          expect(read.status()).toBe(200);
          expect((await read.json()).data).toEqual(fixture.before);
        });
      } finally {
        if (!other.isClosed()) {
          await other.close();
        }
      }
    },
  );
});
