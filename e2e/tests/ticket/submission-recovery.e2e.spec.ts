import { expect, test, type Taskmigo } from "#/sdk";

async function prepareCreation(taskmigo: Taskmigo) {
  const { page, api } = taskmigo;
  const key = "recovery_" + crypto.randomUUID().replaceAll("-", "_");
  const title = "Recovery ticket " + key;
  const typesUrl = new URL("v0/ticket-types", api.browserApiBaseUrl).href;
  const ticketsUrl = new URL("v0/tickets", api.browserApiBaseUrl).href;
  const headers = { Origin: new URL(api.browserApiBaseUrl).origin, "Content-Type": "application/json" };

  await taskmigo.signIn();
  const created = await api.request.post(typesUrl, { headers, data: { key, name: key, fields: [] } });
  expect(created.status()).toBe(201);
  const { data: type } = await created.json();

  await page.goto("/work/tickets/new");
  await page.getByLabel("Ticket type").click();
  await page.getByRole("option", { name: key, exact: true }).click();
  await page.getByLabel("Title", { exact: true }).fill(title);
  await page.getByLabel("Status", { exact: true }).fill("Open");
  await expect(page.getByRole("button", { name: "Create ticket", exact: true })).toBeEnabled();

  return { title, type, ticketsUrl };
}

test.describe("Submission recovery", () => {
  for (const failure of ["connection loss", "HTTP 503"] as const) {
    test(
      "preserves Ticket creation input and permits explicit retry after " + failure,
      {
        annotation: [
          { type: "testcase", description: "TICKET-SCREENS-TC-0011:Xg8BGszl" },
          { type: "requirement", description: "TICKET-UI-0002" },
        ],
      },
      async ({ taskmigo }) => {
        test.setTimeout(90_000);
        const { page, api, context } = taskmigo;
        const fixture = await test.step("Given an editor has entered a valid new Ticket", async () =>
          prepareCreation(taskmigo));

        let rejectedRequests = 0;
        await test.step("When the creation request fails before reaching the server", async () => {
          await context.route(fixture.ticketsUrl, async (route) => {
            if (route.request().method() !== "POST") {
              await route.fallback();

              return;
            }

            rejectedRequests++;
            if (failure === "connection loss") {
              await route.abort("internetdisconnected");
            } else {
              await route.fulfill({ status: 503, contentType: "application/json", body: "{}" });
            }
          });
          try {
            await page.getByRole("button", { name: "Create ticket", exact: true }).click();
            await expect(page.getByText("Unable to create ticket", { exact: true })).toBeVisible();
            await expect(page.getByRole("button", { name: "Create ticket", exact: true })).toBeEnabled();
          } finally {
            await context.unroute(fixture.ticketsUrl);
          }
        });

        await test.step("Then the failed submission preserves the form and creates no Ticket", async () => {
          expect(rejectedRequests).toBe(1);
          await expect(page).toHaveURL(/\/work\/tickets\/new$/);
          await expect(page.getByLabel("Title", { exact: true })).toHaveValue(fixture.title);
          await expect(page.getByLabel("Status", { exact: true })).toHaveValue("Open");
          const listed = await api.request.get(fixture.ticketsUrl, { params: { ticketTypeId: fixture.type.id } });
          expect(listed.status()).toBe(200);
          expect((await listed.json()).data).toEqual([]);
        });

        const accepted =
          await test.step("When the editor explicitly retries after the failure is removed", async () => {
            const [response] = await Promise.all([
              page.waitForResponse(
                (response) => response.request().method() === "POST" && response.url() === fixture.ticketsUrl,
              ),
              page.getByRole("button", { name: "Create ticket", exact: true }).click(),
            ]);
            return response;
          });

        await test.step("Then exactly one Ticket is created with the original input", async () => {
          expect(accepted.status()).toBe(201);
          const { data: ticket } = await accepted.json();
          await expect(page).toHaveURL(/\/work\/tickets$/);
          const listed = await api.request.get(fixture.ticketsUrl, { params: { ticketTypeId: fixture.type.id } });
          expect(listed.status()).toBe(200);
          expect((await listed.json()).data).toEqual([
            expect.objectContaining({ id: ticket.id, title: fixture.title, status: "Open" }),
          ]);
        });
      },
    );
  }

  test(
    "recovers the committed Ticket after its creation response is lost",
    {
      annotation: [
        { type: "requirement", description: "TICKET-UI-0002" },
        { type: "testcase", description: "TICKET-SCREENS-TC-0012:V9MNJ8VI" },
      ],
    },
    async ({ taskmigo }) => {
      test.setTimeout(90_000);
      const { page, api, context } = taskmigo;
      const fixture = await test.step("Given an editor has entered a valid new Ticket", async () =>
        prepareCreation(taskmigo));

      const committedIds: string[] = [];
      await test.step("When the server creates the Ticket but the response is lost", async () => {
        await context.route(fixture.ticketsUrl, async (route) => {
          if (route.request().method() !== "POST") {
            await route.fallback();

            return;
          }

          const response = await route.fetch({ maxRetries: 0 });
          expect(response.status()).toBe(201);
          const { data: ticket } = await response.json();
          committedIds.push(ticket.id);
          await route.abort("connectionreset");
        });
        try {
          await page.getByRole("button", { name: "Create ticket", exact: true }).click();
          await expect(page.getByText("Unable to create ticket", { exact: true })).toBeVisible();
          await expect(page.getByRole("button", { name: "Create ticket", exact: true })).toBeEnabled();
        } finally {
          await context.unroute(fixture.ticketsUrl);
        }
      });

      await test.step("Then the editor is not shown a false success and the server has one Ticket", async () => {
        expect(committedIds).toHaveLength(1);
        await expect(page).toHaveURL(/\/work\/tickets\/new$/);
        await expect(page.getByLabel("Title", { exact: true })).toHaveValue(fixture.title);
        const listed = await api.request.get(fixture.ticketsUrl, { params: { ticketTypeId: fixture.type.id } });
        expect(listed.status()).toBe(200);
        expect((await listed.json()).data).toEqual([
          expect.objectContaining({ id: committedIds[0], title: fixture.title }),
        ]);
      });

      await test.step("When the editor reloads and opens the Ticket list without repeating the write", async () => {
        await page.reload();
        await expect(page.getByRole("heading", { name: "Create ticket", exact: true })).toBeVisible();
        await page.getByRole("link", { name: "Cancel", exact: true }).click();
        await page.getByRole("button", { name: "Filter", exact: true }).click();
        await page.getByLabel("Search by title").fill(fixture.title);
        await page.getByRole("button", { name: "Apply filters" }).click();
      });

      await test.step("Then the new execution realm reads the already committed Ticket", async () => {
        await page.getByRole("link", { name: fixture.title, exact: true }).click();
        await expect(page.getByRole("heading", { name: fixture.title, exact: true })).toBeVisible();
        await expect(page).toHaveURL(new RegExp("/work/tickets/" + committedIds[0] + "$"));
        const listed = await api.request.get(fixture.ticketsUrl, { params: { ticketTypeId: fixture.type.id } });
        expect(listed.status()).toBe(200);
        expect((await listed.json()).data).toEqual([
          expect.objectContaining({ id: committedIds[0], title: fixture.title }),
        ]);
      });
    },
  );

  test(
    "recovers a committed Ticket after reload during a pending creation",
    { annotation: { type: "requirement", description: "TICKET-UI-0002" } },
    async ({ taskmigo }) => {
      test.setTimeout(90_000);
      const { page, api, context } = taskmigo;
      const fixture = await test.step("Given an editor has entered a valid new Ticket", async () =>
        prepareCreation(taskmigo));

      const { promise: held, resolve: release } = Promise.withResolvers<void>();
      const committedIds: string[] = [];

      try {
        await test.step("When the server commits creation but the reply is held during a reload", async () => {
          await context.route(fixture.ticketsUrl, async (route) => {
            if (route.request().method() !== "POST") {
              await route.fallback();

              return;
            }
            const response = await route.fetch({ maxRetries: 0 });
            expect(response.status()).toBe(201);
            committedIds.push((await response.json()).data.id);
            await held;
            await route.abort().catch(() => undefined);
          });
          await page.getByRole("button", { name: "Create ticket", exact: true }).click();
          await expect.poll(() => committedIds.length).toBe(1);
          await expect(page.getByRole("button", { name: "Creating…", exact: true })).toBeDisabled();
          await page.reload({ waitUntil: "domcontentloaded" });
          release();
          await context.unrouteAll({ behavior: "wait" });
        });

        await test.step("Then the new document reads the existing Ticket without replaying creation", async () => {
          await expect(page.getByRole("heading", { name: "Create ticket", exact: true })).toBeVisible();
          await page.getByRole("link", { name: "Cancel", exact: true }).click();
          await page.getByRole("button", { name: "Filter", exact: true }).click();
          await page.getByLabel("Search by title").fill(fixture.title);
          await page.getByRole("button", { name: "Apply filters" }).click();
          await page.getByRole("link", { name: fixture.title, exact: true }).click();
          await expect(page.getByRole("heading", { name: fixture.title, exact: true })).toBeVisible();
          await expect(page).toHaveURL(new RegExp("/work/tickets/" + committedIds[0] + "$"));
          const listed = await api.request.get(fixture.ticketsUrl, { params: { ticketTypeId: fixture.type.id } });
          expect(listed.status()).toBe(200);
          expect((await listed.json()).data).toEqual([
            expect.objectContaining({ id: committedIds[0], title: fixture.title }),
          ]);
          expect(committedIds).toHaveLength(1);
        });
      } finally {
        release();
        await context.unrouteAll({ behavior: "wait" });
      }
    },
  );

  test(
    "does not submit a second Ticket while the first creation is pending",
    {
      annotation: [
        { type: "requirement", description: "TICKET-UI-0002" },
        { type: "testcase", description: "TICKET-SCREENS-TC-0013:tSdy0Ovk" },
      ],
    },
    async ({ taskmigo }) => {
      test.setTimeout(90_000);
      const { page, api, context } = taskmigo;
      const fixture = await test.step("Given an editor has entered a valid new Ticket", async () =>
        prepareCreation(taskmigo));

      const { promise: held, resolve: release } = Promise.withResolvers<void>();
      let submissions = 0;

      try {
        await test.step("When the editor double-clicks Create while the request is held", async () => {
          await context.route(fixture.ticketsUrl, async (route) => {
            if (route.request().method() !== "POST") {
              await route.fallback();

              return;
            }

            submissions++;
            await held;
            await route.continue();
          });
          await page.getByRole("button", { name: "Create ticket", exact: true }).dblclick();
          await expect(page.getByRole("button", { name: "Creating…", exact: true })).toBeDisabled();
          await expect.poll(() => submissions).toBe(1);
        });

        await test.step("Then the form cannot be submitted again until creation is confirmed", async () => {
          await expect(page.getByLabel("Title", { exact: true })).toBeDisabled();
          await expect(page.getByLabel("Status", { exact: true })).toBeDisabled();
          await expect(page.getByRole("button", { name: "Creating…", exact: true })).toBeDisabled();
          const responsePromise = page.waitForResponse(
            (response) => response.request().method() === "POST" && response.url() === fixture.ticketsUrl,
          );
          release();
          const accepted = await responsePromise;
          expect(accepted.status()).toBe(201);
          const { data: ticket } = await accepted.json();
          await expect(page).toHaveURL(/\/work\/tickets$/);
          const listed = await api.request.get(fixture.ticketsUrl, { params: { ticketTypeId: fixture.type.id } });
          expect(listed.status()).toBe(200);
          expect((await listed.json()).data).toEqual([
            expect.objectContaining({ id: ticket.id, title: fixture.title }),
          ]);
          expect(submissions).toBe(1);
        });
      } finally {
        release();
        await context.unroute(fixture.ticketsUrl);
      }
    },
  );
});
