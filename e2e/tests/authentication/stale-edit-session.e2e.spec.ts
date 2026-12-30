import { expect, test, type TicketDetail } from "#/sdk";
import { repairs } from "#/fixtures/tickets.ts";

test.describe("Session loss during editing", { tag: ["@feature/authentication", "@feature/tickets"] }, () => {
  test(
    "refuses an edit saved in a second tab after sign-out and asks that tab to sign in",
    { annotation: { type: "requirement", description: "AUTHENTICATION-FR-0001" } },
    async ({ taskmigo }) => {
      const { api, context, data } = taskmigo;
      const other = await taskmigo.openTab();
      const { ticket } = other.web;

      try {
        const { path, before } =
          await test.step("Given a signed-in editor has changed a Ticket in a second tab", async () => {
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

        await test.step("When the user signs out in the first tab and saves in the second", async () => {
          await taskmigo.web.account.signOut();
          // The tab leaves for the sign-in page at once, so the body of this answer cannot be read.
          const [rejected] = await Promise.all([
            other.page.waitForResponse(
              (response) => response.request().method() === "PATCH" && response.url() === api.url(path),
            ),
            ticket.save.click(),
          ]);
          expect(rejected.status()).toBe(401);
        });

        await test.step("Then the second tab must sign in again", async () => {
          await expect(other.page).toHaveURL((url) => url.pathname === "/login");
          await expect(other.page.getByRole("heading", { name: "Sign in", exact: true })).toBeVisible();
          await expect(ticket.save).toHaveCount(0);
        });

        await test.step("And the API neither changes nor discloses the Ticket", async () => {
          const answers = [
            await api.send("PATCH", path, { data: { title: "Must not persist" } }),
            await api.send("GET", path),
          ];
          for (const { status, body } of answers) {
            expect({ status, body }).toEqual({ status: 401, body: { error: "Authentication required" } });
          }
        });

        await test.step("When the user signs in again", async () => {
          await other.page.close();
          await context.clearCookies();
          await taskmigo.web.signIn();
        });

        await test.step("Then the stored Ticket is as it was before the sign-out", async () => {
          expect(await api.get(path)).toEqual(before);
        });
      } finally {
        await other.page.close();
      }
    },
  );
});
