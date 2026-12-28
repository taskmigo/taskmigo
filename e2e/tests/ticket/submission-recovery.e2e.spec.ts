import type { Route } from "@playwright/test";

import { accepted, expect, test, uniqueKey, type Taskmigo, type Ticket } from "#/sdk";

async function prepareCreation(taskmigo: Taskmigo) {
  const { api, seed, web, context } = taskmigo;
  const title = uniqueKey("recovery");

  await taskmigo.signIn();
  const type = await seed.ticketType();
  await web.newTicket.fill(type.name, title);
  await expect(web.newTicket.create).toBeEnabled();

  return {
    title,
    created: () => api.get("tickets", { ticketTypeId: type.id }),
    /** Handles the requests that create a Ticket. Other requests continue. */
    intercept: (handle: (route: Route) => Promise<void>) =>
      context.route(api.url("tickets"), (route) =>
        route.request().method() === "POST" ? handle(route) : route.fallback(),
      ),
    stopIntercepting: () => context.unroute(api.url("tickets")),
  };
}

/** Sends the request to the server and returns the ID of the Ticket that it created. */
async function commit(route: Route): Promise<string> {
  const response = await route.fetch({ maxRetries: 0 });
  expect(response.status()).toBe(201);

  return (await response.json()).data.id;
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
        const { page, web } = taskmigo;
        const { newTicket } = web;
        const fixture = await test.step("Given an editor has entered a valid new Ticket", async () =>
          prepareCreation(taskmigo));

        let rejectedRequests = 0;
        await test.step("When the creation request fails before reaching the server", async () => {
          await fixture.intercept(async (route) => {
            rejectedRequests++;
            if (failure === "connection loss") {
              await route.abort("internetdisconnected");
            } else {
              await route.fulfill({ status: 503, contentType: "application/json", body: "{}" });
            }
          });
          try {
            await newTicket.create.click();
            await expect(page.getByText("Unable to create ticket", { exact: true })).toBeVisible();
            await expect(newTicket.create).toBeEnabled();
          } finally {
            await fixture.stopIntercepting();
          }
        });

        await test.step("Then the failed submission preserves the form and creates no Ticket", async () => {
          expect(rejectedRequests).toBe(1);
          await expect(page).toHaveURL(/\/work\/tickets\/new$/);
          await expect(newTicket.title).toHaveValue(fixture.title);
          await expect(newTicket.status).toHaveValue("Open");
          expect(await fixture.created()).toEqual([]);
        });

        const retried = await test.step("When the editor explicitly retries after the failure is removed", async () =>
          web.answerTo<Ticket>("POST", "tickets", () => newTicket.create.click()));

        await test.step("Then exactly one Ticket is created with the original input", async () => {
          const { id } = accepted(retried, 201);
          await expect(page).toHaveURL(/\/work\/tickets$/);
          expect(await fixture.created()).toEqual([
            expect.objectContaining({ id, title: fixture.title, status: "Open" }),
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
      const { page, web } = taskmigo;
      const { newTicket } = web;
      const fixture = await test.step("Given an editor has entered a valid new Ticket", async () =>
        prepareCreation(taskmigo));

      const committedIds: string[] = [];
      await test.step("When the server creates the Ticket but the response is lost", async () => {
        await fixture.intercept(async (route) => {
          committedIds.push(await commit(route));
          await route.abort("connectionreset");
        });
        try {
          await newTicket.create.click();
          await expect(page.getByText("Unable to create ticket", { exact: true })).toBeVisible();
          await expect(newTicket.create).toBeEnabled();
        } finally {
          await fixture.stopIntercepting();
        }
      });

      await test.step("Then the editor is not shown a false success and the server has one Ticket", async () => {
        expect(committedIds).toHaveLength(1);
        await expect(page).toHaveURL(/\/work\/tickets\/new$/);
        await expect(newTicket.title).toHaveValue(fixture.title);
        expect(await fixture.created()).toEqual([
          expect.objectContaining({ id: committedIds[0], title: fixture.title }),
        ]);
      });

      await test.step("When the editor reloads and opens the Ticket list without repeating the write", async () => {
        await page.reload();
        await expect(page.getByRole("heading", { name: "Create ticket", exact: true })).toBeVisible();
        await page.getByRole("link", { name: "Cancel", exact: true }).click();
        await web.tickets.search(fixture.title);
      });

      await test.step("Then the new execution realm reads the already committed Ticket", async () => {
        await page.getByRole("link", { name: fixture.title, exact: true }).click();
        await expect(web.ticket.heading(fixture.title)).toBeVisible();
        await expect(page).toHaveURL(new RegExp(`/work/tickets/${committedIds[0]}$`));
        expect(await fixture.created()).toEqual([
          expect.objectContaining({ id: committedIds[0], title: fixture.title }),
        ]);
      });
    },
  );

  test(
    "recovers a committed Ticket after reload during a pending creation",
    { annotation: { type: "requirement", description: "TICKET-UI-0002" } },
    async ({ taskmigo }) => {
      const { page, context, web } = taskmigo;
      const fixture = await test.step("Given an editor has entered a valid new Ticket", async () =>
        prepareCreation(taskmigo));

      const { promise: held, resolve: release } = Promise.withResolvers<void>();
      const committedIds: string[] = [];

      try {
        await test.step("When the server commits creation but the reply is held during a reload", async () => {
          await fixture.intercept(async (route) => {
            committedIds.push(await commit(route));
            await held;
            await route.abort().catch(() => undefined);
          });
          await web.newTicket.create.click();
          await expect.poll(() => committedIds.length).toBe(1);
          await expect(page.getByRole("button", { name: "Creating…", exact: true })).toBeDisabled();
          await page.reload({ waitUntil: "domcontentloaded" });
          release();
          await context.unrouteAll({ behavior: "wait" });
        });

        await test.step("Then the new document reads the existing Ticket without replaying creation", async () => {
          await expect(page.getByRole("heading", { name: "Create ticket", exact: true })).toBeVisible();
          await page.getByRole("link", { name: "Cancel", exact: true }).click();
          await web.tickets.search(fixture.title);
          await page.getByRole("link", { name: fixture.title, exact: true }).click();
          await expect(web.ticket.heading(fixture.title)).toBeVisible();
          await expect(page).toHaveURL(new RegExp(`/work/tickets/${committedIds[0]}$`));
          expect(await fixture.created()).toEqual([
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
      const { page, web } = taskmigo;
      const { newTicket } = web;
      const creating = page.getByRole("button", { name: "Creating…", exact: true });
      const fixture = await test.step("Given an editor has entered a valid new Ticket", async () =>
        prepareCreation(taskmigo));

      const { promise: held, resolve: release } = Promise.withResolvers<void>();
      let submissions = 0;

      try {
        await test.step("When the editor double-clicks Create while the request is held", async () => {
          await fixture.intercept(async (route) => {
            submissions++;
            await held;
            await route.continue();
          });
          await newTicket.create.dblclick();
          await expect(creating).toBeDisabled();
          await expect.poll(() => submissions).toBe(1);
        });

        await test.step("Then the form cannot be submitted again until creation is confirmed", async () => {
          await expect(newTicket.title).toBeDisabled();
          await expect(newTicket.status).toBeDisabled();
          await expect(creating).toBeDisabled();
          const answer = await web.answerTo<Ticket>("POST", "tickets", async () => release());
          const { id } = accepted(answer, 201);
          await expect(page).toHaveURL(/\/work\/tickets$/);
          expect(await fixture.created()).toEqual([expect.objectContaining({ id, title: fixture.title })]);
          expect(submissions).toBe(1);
        });
      } finally {
        release();
        await fixture.stopIntercepting();
      }
    },
  );
});
