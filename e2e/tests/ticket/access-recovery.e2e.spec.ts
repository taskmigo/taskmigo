import { expect, test, type Taskmigo } from "#/sdk";

async function prepareTicket(taskmigo: Taskmigo) {
  const { api } = taskmigo;
  const key = "access_" + crypto.randomUUID().replaceAll("-", "_");
  const title = "Access " + key;
  const typesUrl = new URL("v0/ticket-types", api.browserApiBaseUrl).href;
  const ticketsUrl = new URL("v0/tickets", api.browserApiBaseUrl).href;
  const origin = new URL(api.browserApiBaseUrl).origin;
  const headers = { Origin: origin, "Content-Type": "application/json" };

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
  return { url, origin, headers, before, title, detailPath: "/work/tickets/" + ticket.id };
}

test.describe("Access rejection and recovery", () => {
  test("rejects valid Ticket mutations with a missing or foreign Origin", async ({ taskmigo }) => {
    test.setTimeout(90_000);
    const { api } = taskmigo;
    const fixture = await test.step("Given a signed-in editor and an existing Ticket", async () =>
      prepareTicket(taskmigo));

    const rejected = await test.step("When valid mutations are submitted with untrusted origins", async () => {
      return Array.fromAsync([undefined, "null", "https://untrusted.invalid"], (origin) => {
        const headers = { "Content-Type": "application/json", ...(origin === undefined ? {} : { Origin: origin }) };
        return api.request.patch(fixture.url, {
          headers,
          data: { title: "Must not persist", status: "Closed" },
        });
      });
    });

    await test.step("Then every request is forbidden and the complete Ticket is unchanged", async () => {
      for (const response of rejected) {
        expect(response.status()).toBe(403);
        expect(await response.json()).toEqual({ error: "Cross-origin browser API request rejected" });
        expect(response.headers()["cache-control"]).toBe("private, no-store");
      }
      const read = await api.request.get(fixture.url);
      expect(read.status()).toBe(200);
      expect((await read.json()).data).toEqual(fixture.before);
    });

    await test.step("When the editor submits the valid mutation from the application origin", async () => {
      const response = await api.request.patch(fixture.url, {
        headers: fixture.headers,
        data: { title: "Allowed change", status: "Closed" },
      });
      expect(response.status()).toBe(200);
    });

    await test.step("Then the same-origin change persists", async () => {
      const read = await api.request.get(fixture.url);
      expect(read.status()).toBe(200);
      expect((await read.json()).data.ticket).toMatchObject({ title: "Allowed change", status: "Closed" });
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
      test.setTimeout(90_000);
      const { api, page, context } = taskmigo;
      const fixture = await test.step("Given an editor has changed a Ticket without saving", async () => {
        const fixture = await prepareTicket(taskmigo);
        await page.goto(fixture.detailPath);
        await expect(page.getByRole("heading", { name: fixture.title, exact: true })).toBeVisible();
        await page.getByRole("button", { name: "Edit ticket" }).click();
        await page.getByLabel("Title", { exact: true }).fill("Denied change");
        await page.getByLabel("Status", { exact: true }).fill("Closed");
        return fixture;
      });

      let attempts = 0;
      try {
        await test.step("When the update receives an injected forbidden response", async () => {
          await context.route(fixture.url, async (route) => {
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
          await page.getByRole("button", { name: "Save changes" }).click();
          await expect(page.getByText("Unable to update ticket", { exact: true })).toBeVisible();
        });

        await test.step("Then the editor sees failure and retains the unsaved input", async () => {
          expect(attempts).toBe(1);
          await expect(page.getByRole("heading", { name: "Edit ticket", exact: true })).toBeVisible();
          await expect(page.getByLabel("Title", { exact: true })).toHaveValue("Denied change");
          await expect(page.getByLabel("Status", { exact: true })).toHaveValue("Closed");
          await expect(page.getByRole("button", { name: "Save changes" })).toBeEnabled();
          await expect(page.getByRole("button", { name: "Cancel", exact: true })).toBeEnabled();
          const read = await api.request.get(fixture.url);
          expect(read.status()).toBe(200);
          expect((await read.json()).data).toEqual(fixture.before);
        });
      } finally {
        await context.unroute(fixture.url);
      }

      await test.step("When the editor cancels the rejected change", async () => {
        await page.getByRole("button", { name: "Cancel", exact: true }).click();
      });

      await test.step("Then read-only detail displays the original persisted Ticket", async () => {
        await expect(page.getByRole("heading", { name: fixture.title, exact: true })).toBeVisible();
        await expect(page.getByRole("heading", { name: "Edit ticket", exact: true })).toHaveCount(0);
        const read = await api.request.get(fixture.url);
        expect(read.status()).toBe(200);
        expect((await read.json()).data).toEqual(fixture.before);
      });
    },
  );

  test(
    "requires sign-in after the actual Save action in a stale authenticated tab",
    { annotation: { type: "requirement", description: "AUTHENTICATION-FR-0001" } },
    async ({ taskmigo }) => {
      test.setTimeout(90_000);
      const { api, page, context } = taskmigo;
      const other = await context.newPage();
      try {
        const fixture = await test.step("Given a second tab has an unsaved Ticket edit", async () => {
          const fixture = await prepareTicket(taskmigo);
          await other.goto(new URL(fixture.detailPath, fixture.origin).href);
          await expect(other.getByRole("heading", { name: fixture.title, exact: true })).toBeVisible();
          await other.getByRole("button", { name: "Edit ticket" }).click();
          await other.getByLabel("Title", { exact: true }).fill("Stale session change");
          // A page read that is answered after the sign-out sends the tab to sign in, so let the page finish loading.
          await other.waitForLoadState("networkidle");
          return fixture;
        });

        await test.step("When the user signs out and submits the stale form", async () => {
          await taskmigo.web.account.signOut();
          const [response] = await Promise.all([
            other.waitForResponse(
              (response) => response.url() === fixture.url && response.request().method() === "PATCH",
            ),
            other.getByRole("button", { name: "Save changes" }).click(),
          ]);
          expect(response.status()).toBe(401);
        });

        await test.step("Then the stale tab must authenticate again", async () => {
          await expect(other).toHaveURL((url) => url.pathname === "/login");
          await expect(other.getByRole("heading", { name: "Sign in", exact: true })).toBeVisible();
          await expect(other.getByRole("button", { name: "Save changes" })).toHaveCount(0);
        });

        await test.step("When the user establishes a fresh session", async () => {
          await other.close();
          await context.clearCookies();
          await taskmigo.web.signIn();
        });

        await test.step("Then the rejected edit has not changed the persisted Ticket", async () => {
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
