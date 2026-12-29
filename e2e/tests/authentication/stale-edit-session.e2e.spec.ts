import { expect, test, type TicketDetail } from "#/sdk";
import { repairs } from "#/fixtures/tickets.ts";

test.describe("Session loss during editing", () => {
  test(
    "rejects a Ticket mutation from a second tab after the user signs out",
    { annotation: { type: "requirement", description: "AUTHENTICATION-FR-0001" } },
    async ({ taskmigo }) => {
      const { api, context, data } = taskmigo;
      const other = await taskmigo.openTab();
      const { ticket } = other.web;

      try {
        const { path, before } =
          await test.step("Given a signed-in editor has opened a Ticket in a second tab", async () => {
            await taskmigo.web.signIn();
            const { id, title } = (await data.load(repairs)).tickets.projector;
            const path = `tickets/${id}`;
            const before = await api.get<TicketDetail>(path);
            expect(before.ticket).toMatchObject({ id, title, status: "Open" });

            await ticket.open(id);
            await expect(ticket.heading(title)).toBeVisible();
            await ticket.edit.click();
            await ticket.title.fill("Must not persist");
            // A page read that is answered after the sign-out sends the tab to sign in, so let the page finish loading.
            await other.page.waitForLoadState("networkidle");

            return { path, before };
          });

        await test.step("When the user signs out in the first tab", async () => {
          await taskmigo.web.account.signOut();
        });

        const rejected = await test.step("And the stale tab attempts a same-origin mutation", async () =>
          other.page.evaluate(async (url) => {
            const response = await fetch(url, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ title: "Must not persist" }),
            });
            return { status: response.status, body: await response.json() };
          }, api.url(path)));

        await test.step("Then the mutation is refused and no Ticket data is disclosed", async () => {
          expect(rejected).toEqual({ status: 401, body: { error: "Authentication required" } });
          const read = await api.send("GET", path);
          expect(read.status).toBe(401);
          expect(read.body).toEqual({ error: "Authentication required" });
        });

        await test.step("When the user starts a new authenticated session", async () => {
          await other.page.close();
          await context.clearCookies();
          await taskmigo.web.signIn();
        });

        await test.step("Then the persisted Ticket is identical to its state before sign-out", async () => {
          expect(await api.get(path)).toEqual(before);
        });
      } finally {
        await other.page.close();
      }
    },
  );
});
