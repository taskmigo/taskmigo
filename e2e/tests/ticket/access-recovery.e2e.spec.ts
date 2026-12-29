import { expect, test, type Taskmigo, type TicketDetail } from "#/sdk";
import { repairs } from "#/fixtures/tickets.ts";

async function loadTicket(taskmigo: Taskmigo) {
  const { api, data } = taskmigo;

  await taskmigo.web.signIn();
  const { id, title } = (await data.load(repairs)).tickets.projector;
  const before = await api.get<TicketDetail>(`tickets/${id}`);
  expect(before.ticket).toMatchObject({ id, title, status: "Open" });

  return { id, path: `tickets/${id}`, title, before };
}

test.describe("Access rejection and recovery", () => {
  test("rejects valid Ticket mutations with a missing or foreign Origin", async ({ taskmigo }) => {
    const { api } = taskmigo;
    const original = await test.step("Given a signed-in editor and an existing Ticket", async () =>
      loadTicket(taskmigo));

    const rejected = await test.step("When valid mutations are submitted with untrusted origins", async () =>
      Array.fromAsync([null, "null", "https://untrusted.invalid"], (origin) =>
        api.send("PATCH", original.path, { origin, data: { title: "Must not persist", status: "Closed" } }),
      ));

    await test.step("Then every request is forbidden and the complete Ticket is unchanged", async () => {
      for (const { status, headers, body } of rejected) {
        expect(status).toBe(403);
        expect(body).toEqual({ error: "Cross-origin browser API request rejected" });
        expect(headers["cache-control"]).toBe("private, no-store");
      }
      expect(await api.get(original.path)).toEqual(original.before);
    });

    const allowed = { title: original.title + " (changed)", status: "Closed" };
    await test.step("When the editor submits the valid mutation from the application origin", async () => {
      await api.patch(original.path, allowed);
    });

    await test.step("Then the same-origin change persists", async () => {
      const { ticket } = await api.get<TicketDetail>(original.path);
      expect(ticket).toMatchObject(allowed);
    });
  });

  test(
    "preserves unsaved changes when the Ticket update receives a forbidden response",
    {
      annotation: [
        { type: "requirement", description: "TICKET-AC-0004" },
        { type: "testcase", description: "TICKET-SCREENS-TC-0033:wctwJxL2" },
      ],
    },
    async ({ taskmigo }) => {
      const { api, page, context } = taskmigo;
      const { ticket } = taskmigo.web;
      const original = await test.step("Given an editor has changed a Ticket without saving", async () => {
        const original = await loadTicket(taskmigo);
        await ticket.open(original.id);
        await expect(ticket.heading(original.title)).toBeVisible();
        await ticket.edit.click();
        await ticket.title.fill("Denied change");
        await ticket.status.fill("Closed");
        return original;
      });

      const url = api.url(original.path);
      let attempts = 0;
      try {
        await test.step("When the update receives an injected forbidden response", async () => {
          await context.route(url, async (route) => {
            if (route.request().method() !== "PATCH") {
              await route.fallback();

              return;
            }
            attempts++;
            await route.fulfill({
              status: 403,
              json: { error: { code: "FORBIDDEN", message: "Access is denied" }, data: null, success: false },
            });
          });
          await ticket.save.click();
          await expect(page.getByText("Unable to update ticket", { exact: true })).toBeVisible();
        });

        await test.step("Then the editor sees failure and retains the unsaved input", async () => {
          expect(attempts).toBe(1);
          await expect(ticket.heading("Edit ticket")).toBeVisible();
          await expect(ticket.title).toHaveValue("Denied change");
          await expect(ticket.status).toHaveValue("Closed");
          await expect(ticket.save).toBeEnabled();
          await expect(ticket.cancel).toBeEnabled();
          expect(await api.get(original.path)).toEqual(original.before);
        });
      } finally {
        await context.unroute(url);
      }

      await test.step("When the editor cancels the rejected change", async () => {
        await ticket.cancel.click();
      });

      await test.step("Then read-only detail displays the original persisted Ticket", async () => {
        await expect(ticket.heading(original.title)).toBeVisible();
        await expect(ticket.heading("Edit ticket")).toHaveCount(0);
        expect(await api.get(original.path)).toEqual(original.before);
      });
    },
  );

  test(
    "requires sign-in after the actual Save action in a stale authenticated tab",
    { annotation: { type: "requirement", description: "AUTHENTICATION-FR-0001" } },
    async ({ taskmigo }) => {
      const { api, context } = taskmigo;
      const other = await taskmigo.openTab();
      const { ticket } = other.web;
      try {
        const original = await test.step("Given a second tab has an unsaved Ticket edit", async () => {
          const original = await loadTicket(taskmigo);
          await ticket.open(original.id);
          await expect(ticket.heading(original.title)).toBeVisible();
          await ticket.edit.click();
          await ticket.title.fill("Stale session change");
          // A page read that is answered after the sign-out sends the tab to sign in, so let the page finish loading.
          await other.page.waitForLoadState("networkidle");
          return original;
        });

        await test.step("When the user signs out and submits the stale form", async () => {
          await taskmigo.web.account.signOut();
          // The tab leaves for the sign-in page at once, so the body of this answer cannot be read.
          const [rejected] = await Promise.all([
            other.page.waitForResponse(
              (response) => response.request().method() === "PATCH" && response.url() === api.url(original.path),
            ),
            ticket.save.click(),
          ]);
          expect(rejected.status()).toBe(401);
        });

        await test.step("Then the stale tab must authenticate again", async () => {
          await expect(other.page).toHaveURL((url) => url.pathname === "/login");
          await expect(other.page.getByRole("heading", { name: "Sign in", exact: true })).toBeVisible();
          await expect(ticket.save).toHaveCount(0);
        });

        await test.step("When the user establishes a fresh session", async () => {
          await other.page.close();
          await context.clearCookies();
          await taskmigo.web.signIn();
        });

        await test.step("Then the rejected edit has not changed the persisted Ticket", async () => {
          expect(await api.get(original.path)).toEqual(original.before);
        });
      } finally {
        await other.page.close();
      }
    },
  );
});
