import { expect, test, type Taskmigo } from "#/sdk";

async function createTickets(taskmigo: Taskmigo) {
  const { api } = taskmigo;
  const key = "read_" + crypto.randomUUID().replaceAll("-", "_");
  const first = key + "_first";
  const second = key + "_second";
  const ticketsUrl = new URL("v0/tickets", api.browserApiBaseUrl).href;
  const typesUrl = new URL("v0/ticket-types", api.browserApiBaseUrl).href;
  const headers = { Origin: new URL(api.browserApiBaseUrl).origin, "Content-Type": "application/json" };

  await taskmigo.signIn();
  const createdType = await api.request.post(typesUrl, { headers, data: { key, name: key, fields: [] } });
  expect(createdType.status()).toBe(201);
  const { data: type } = await createdType.json();

  const ids: string[] = [];
  for (const title of [first, second]) {
    const created = await api.request.post(ticketsUrl, {
      headers,
      data: {
        ticketTypeId: type.id,
        expectedTemplateVersionId: type.currentTemplate.id,
        title,
        status: "Open",
      },
    });
    expect(created.status()).toBe(201);
    ids.push((await created.json()).data.id);
  }

  return { first, second, ticketsUrl, firstId: ids[0] };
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
      test.setTimeout(90_000);
      const { page, context } = taskmigo;
      const fixture = await test.step("Given two Tickets with distinct searchable titles", async () => {
        const fixture = await createTickets(taskmigo);
        await page.goto("/work/tickets");
        await expect(page.getByRole("link", { name: fixture.first, exact: true })).toBeVisible();
        await expect(page.getByRole("link", { name: fixture.second, exact: true })).toBeVisible();
        return fixture;
      });

      const { promise: held, resolve: release } = Promise.withResolvers<void>();
      let captured = false;
      const match = (url: URL) =>
        url.origin + url.pathname === fixture.ticketsUrl &&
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

          await page.getByRole("button", { name: "Filter", exact: true }).click();
          await page.getByLabel("Search by title").fill(fixture.first);
          await page.getByRole("button", { name: "Apply filters" }).click();
          await expect.poll(() => captured).toBe(true);
        });

        await test.step("Then the pending filter preserves the previous results and prevents another submission", async () => {
          await expect(page.getByLabel("Search by title")).toBeDisabled();
          await expect(page.getByRole("button", { name: "Apply filters" })).toBeDisabled();
          await expect(page.getByRole("link", { name: fixture.first, exact: true })).toBeVisible();
          await expect(page.getByRole("link", { name: fixture.second, exact: true })).toBeVisible();
        });

        await test.step("When the first read completes and the user applies the second filter", async () => {
          release();
          await context.unrouteAll({ behavior: "wait" });
          await expect(page.getByRole("link", { name: fixture.first, exact: true })).toBeVisible();
          await expect(page.getByRole("link", { name: fixture.second, exact: true })).toHaveCount(0);
          await page.getByRole("button", { name: "Filter (1)", exact: true }).click();
          await expect(page.getByLabel("Search by title")).toHaveValue(fixture.first);
          await page.getByLabel("Search by title").fill(fixture.second);
          await page.getByRole("button", { name: "Apply filters" }).click();
        });

        await test.step("Then only the latest applied filter determines the results", async () => {
          await expect(page.getByRole("link", { name: fixture.second, exact: true })).toBeVisible();
          await expect(page.getByRole("link", { name: fixture.first, exact: true })).toHaveCount(0);
          await expect(page.getByText("Unable to load tickets", { exact: true })).toHaveCount(0);
          await expect(page.getByText("Showing 1–1 of 1 tickets", { exact: true })).toBeVisible();
          await page.getByRole("button", { name: "Filter (1)", exact: true }).click();
          await expect(page.getByLabel("Search by title")).toHaveValue(fixture.second);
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
      const { page, context } = taskmigo;
      const fixture = await test.step("Given an authenticated user and a persisted Ticket", async () =>
        createTickets(taskmigo));
      const detailUrl = fixture.ticketsUrl + "/" + fixture.firstId;
      const { promise: held, resolve: release } = Promise.withResolvers<void>();
      const breadcrumb = page.getByRole("navigation", { name: "breadcrumb" });
      let captured = false;

      try {
        await test.step("When the Ticket detail response is delayed", async () => {
          await context.route(detailUrl, async (route) => {
            const response = await route.fetch({ maxRetries: 0 });
            captured = true;
            await held;
            await route.fulfill({ response });
          });

          await page.goto("/work/tickets/" + fixture.firstId);
          await expect.poll(() => captured).toBe(true);
        });

        await test.step("Then the breadcrumb shows a skeleton and the page announces loading", async () => {
          await expect(breadcrumb.locator('[data-slot="skeleton"]')).toBeVisible();
          await expect(page.getByRole("status").filter({ hasText: "Loading ticket" })).toBeVisible();
          await expect(breadcrumb).not.toContainText(fixture.first);
        });

        await test.step("When the Ticket detail response completes", async () => {
          release();
        });

        await test.step("Then the breadcrumb shows the saved title instead of the skeleton", async () => {
          await expect(breadcrumb).toContainText(fixture.first);
          await expect(breadcrumb.locator('[data-slot="skeleton"]')).toHaveCount(0);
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
      test.setTimeout(90_000);
      const { page, context } = taskmigo;
      const fixture = await test.step("Given an authenticated user and a persisted Ticket", async () =>
        createTickets(taskmigo));

      const detailUrl = fixture.ticketsUrl + "/" + fixture.firstId;
      let failures = 0;
      await test.step("When the Ticket detail request returns HTTP 503", async () => {
        await context.route(detailUrl, async (route) => {
          failures++;
          await route.fulfill({ status: 503, contentType: "application/json", body: "{}" });
        });
        try {
          await page.goto("/work/tickets/" + fixture.firstId);
          await expect(page.getByText(/^Unable to load ticket\b/)).toBeVisible();
          await expect(page.getByRole("button", { name: "Try again", exact: true })).toBeVisible();
        } finally {
          await context.unroute(detailUrl);
        }
      });

      await test.step("Then the failed read is not represented as a loaded Ticket", async () => {
        expect(failures).toBe(1);
        await expect(page.getByRole("heading", { name: fixture.first, exact: true })).toHaveCount(0);
        await expect(page.getByRole("button", { name: "Edit ticket", exact: true })).toHaveCount(0);
        await expect(page.getByRole("navigation", { name: "breadcrumb" })).not.toContainText(fixture.first);
        await expect(
          page.getByRole("navigation", { name: "breadcrumb" }).locator('[data-slot="skeleton"]'),
        ).toHaveCount(0);
      });

      await test.step("When the user explicitly retries after service recovery", async () => {
        await page.getByRole("button", { name: "Try again", exact: true }).click();
      });

      await test.step("Then the original Ticket is displayed in read-only mode", async () => {
        await expect(page.getByRole("heading", { name: fixture.first, exact: true })).toBeVisible();
        await expect(page.getByRole("navigation", { name: "breadcrumb" })).toContainText(fixture.first);
        await expect(page.getByRole("button", { name: "Edit ticket", exact: true })).toBeVisible();
        await expect(page.getByText(/^Unable to load ticket\b/)).toHaveCount(0);
        await expect(page.getByLabel("Title", { exact: true })).toHaveCount(0);
      });
    },
  );
});
