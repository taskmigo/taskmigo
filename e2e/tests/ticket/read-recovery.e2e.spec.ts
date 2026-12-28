import { expect, test, uniqueKey, type Taskmigo } from "#/sdk";

async function createTickets(taskmigo: Taskmigo) {
  const { seed } = taskmigo;
  const key = uniqueKey("read");
  const first = key + "_first";
  const second = key + "_second";

  await taskmigo.signIn();
  const type = await seed.ticketType();
  const { id: firstId } = await seed.ticket(type, { title: first });
  await seed.ticket(type, { title: second });

  return { first, second, firstId };
}

test.describe("Read recovery", () => {
  test(
    "preserves applied results and serializes filter submissions during a delayed read",
    {
      annotation: [
        { type: "requirement", description: "TICKET-UI-0001" },
        { type: "testcase", description: "TICKET-SCREENS-TC-0004:4YczoQwC" },
      ],
    },
    async ({ taskmigo }) => {
      const { page, context, api, web } = taskmigo;
      const { tickets } = web;
      const fixture = await test.step("Given two Tickets with distinct searchable titles", async () => {
        const fixture = await createTickets(taskmigo);
        await tickets.open();
        await expect(page.getByRole("link", { name: fixture.first, exact: true })).toBeVisible();
        await expect(page.getByRole("link", { name: fixture.second, exact: true })).toBeVisible();
        return fixture;
      });

      const { promise: held, resolve: release } = Promise.withResolvers<void>();
      let captured = false;
      const match = (url: URL) =>
        url.origin + url.pathname === api.url("tickets") &&
        url.searchParams.get("filterBy") === `contains(object.title, "${fixture.first}")`;

      try {
        await test.step("When the first filter response is held after Apply", async () => {
          await context.route(match, async (route) => {
            const response = await route.fetch({ maxRetries: 0 });
            expect(response.status()).toBe(200);
            expect((await response.json()).data).toEqual([expect.objectContaining({ title: fixture.first })]);
            captured = true;
            await held;
            await route.fulfill({ response });
          });

          await tickets.search(fixture.first);
          await expect.poll(() => captured).toBe(true);
        });

        await test.step("Then the pending filter preserves the previous results and prevents another submission", async () => {
          await expect(tickets.searchText).toBeDisabled();
          await expect(tickets.applyFilters).toBeDisabled();
          await expect(page.getByRole("link", { name: fixture.first, exact: true })).toBeVisible();
          await expect(page.getByRole("link", { name: fixture.second, exact: true })).toBeVisible();
        });

        await test.step("When the first read completes and the user applies the second filter", async () => {
          release();
          await context.unrouteAll({ behavior: "wait" });
          await expect(page.getByRole("link", { name: fixture.first, exact: true })).toBeVisible();
          await expect(page.getByRole("link", { name: fixture.second, exact: true })).toHaveCount(0);
          await page.getByRole("button", { name: "Filter (1)", exact: true }).click();
          await expect(tickets.searchText).toHaveValue(fixture.first);
          await tickets.searchText.fill(fixture.second);
          await tickets.applyFilters.click();
        });

        await test.step("Then only the latest applied filter determines the results", async () => {
          await expect(page.getByRole("link", { name: fixture.second, exact: true })).toBeVisible();
          await expect(page.getByRole("link", { name: fixture.first, exact: true })).toHaveCount(0);
          await expect(page.getByText("Unable to load tickets", { exact: true })).toHaveCount(0);
          await expect(page.getByText("Showing 1–1 of 1 tickets", { exact: true })).toBeVisible();
          await page.getByRole("button", { name: "Filter (1)", exact: true }).click();
          await expect(tickets.searchText).toHaveValue(fixture.second);
          await page.getByRole("button", { name: "Cancel", exact: true }).click();
        });
      } finally {
        release();
        await context.unrouteAll({ behavior: "wait" });
      }
    },
  );

  test(
    "shows a breadcrumb skeleton while the Ticket title is loading",
    {
      annotation: [
        { type: "requirement", description: "TICKET-UI-0003" },
        { type: "testcase", description: "TICKET-SCREENS-TC-0025:5DTAchZu" },
      ],
    },
    async ({ taskmigo }) => {
      const { page, context, api } = taskmigo;
      const { ticket } = taskmigo.web;
      const fixture = await test.step("Given an authenticated user and a persisted Ticket", async () =>
        createTickets(taskmigo));
      const detailUrl = api.url(`tickets/${fixture.firstId}`);
      const { promise: held, resolve: release } = Promise.withResolvers<void>();
      let captured = false;

      try {
        await test.step("When the Ticket detail response is delayed", async () => {
          await context.route(detailUrl, async (route) => {
            const response = await route.fetch({ maxRetries: 0 });
            captured = true;
            await held;
            await route.fulfill({ response });
          });

          await ticket.open(fixture.firstId);
          await expect.poll(() => captured).toBe(true);
        });

        await test.step("Then the breadcrumb shows a skeleton and the page announces loading", async () => {
          await expect(ticket.breadcrumb.locator('[data-slot="skeleton"]')).toBeVisible();
          await expect(page.getByRole("status").filter({ hasText: "Loading ticket" })).toBeVisible();
          await expect(ticket.breadcrumb).not.toContainText(fixture.first);
        });

        await test.step("When the Ticket detail response completes", async () => {
          release();
        });

        await test.step("Then the breadcrumb shows the saved title instead of the skeleton", async () => {
          await expect(ticket.breadcrumb).toContainText(fixture.first);
          await expect(ticket.breadcrumb.locator('[data-slot="skeleton"]')).toHaveCount(0);
        });
      } finally {
        release();
        await context.unrouteAll({ behavior: "wait" });
      }
    },
  );

  test(
    "recovers a failed Ticket detail read through explicit retry",
    {
      annotation: [
        { type: "requirement", description: "TICKET-UI-0003" },
        { type: "testcase", description: "TICKET-SCREENS-TC-0026:PoJmVsDB" },
      ],
    },
    async ({ taskmigo }) => {
      const { page, context, api } = taskmigo;
      const { ticket } = taskmigo.web;
      const fixture = await test.step("Given an authenticated user and a persisted Ticket", async () =>
        createTickets(taskmigo));

      const detailUrl = api.url(`tickets/${fixture.firstId}`);
      let failures = 0;
      await test.step("When the Ticket detail request returns HTTP 503", async () => {
        await context.route(detailUrl, async (route) => {
          failures++;
          await route.fulfill({ status: 503, contentType: "application/json", body: "{}" });
        });
        try {
          await ticket.open(fixture.firstId);
          await expect(page.getByText(/^Unable to load ticket\b/)).toBeVisible();
          await expect(page.getByRole("button", { name: "Try again", exact: true })).toBeVisible();
        } finally {
          await context.unroute(detailUrl);
        }
      });

      await test.step("Then the failed read is not represented as a loaded Ticket", async () => {
        expect(failures).toBe(1);
        await expect(ticket.heading(fixture.first)).toHaveCount(0);
        await expect(ticket.edit).toHaveCount(0);
        await expect(ticket.breadcrumb).not.toContainText(fixture.first);
        await expect(ticket.breadcrumb.locator('[data-slot="skeleton"]')).toHaveCount(0);
      });

      await test.step("When the user explicitly retries after service recovery", async () => {
        await page.getByRole("button", { name: "Try again", exact: true }).click();
      });

      await test.step("Then the original Ticket is displayed in read-only mode", async () => {
        await expect(ticket.heading(fixture.first)).toBeVisible();
        await expect(ticket.breadcrumb).toContainText(fixture.first);
        await expect(ticket.edit).toBeVisible();
        await expect(page.getByText(/^Unable to load ticket\b/)).toHaveCount(0);
        await expect(ticket.title).toHaveCount(0);
      });
    },
  );
});
