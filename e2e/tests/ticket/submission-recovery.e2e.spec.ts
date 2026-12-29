import type { Route } from "@playwright/test";

import { accepted, expect, test, type Created, type Taskmigo } from "#/sdk";
import { repairs, repairType } from "#/fixtures/tickets.ts";

async function prepareCreation(taskmigo: Taskmigo) {
  const { api, data, web, context } = taskmigo;
  const { title } = data.values(repairs).tickets.projector;

  await taskmigo.signIn();
  const { type } = await data.load(repairType);
  await web.newTicket.fill(type.name, title);
  await expect(web.newTicket.create).toBeEnabled();

  return {
    title,
    created: () => api.get("tickets", { ticketTypeId: type.id, filterBy: `object.title == "${title}"` }),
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
        const creation = await test.step("Given an editor has entered a valid new Ticket", async () =>
          prepareCreation(taskmigo));

        let rejectedRequests = 0;
        await test.step("When the creation request fails before reaching the server", async () => {
          await creation.intercept(async (route) => {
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
            await creation.stopIntercepting();
          }
        });

        await test.step("Then the failed submission preserves the form and creates no Ticket", async () => {
          expect(rejectedRequests).toBe(1);
          await expect(page).toHaveURL(/\/work\/tickets\/new$/);
          await expect(newTicket.title).toHaveValue(creation.title);
          await expect(newTicket.status).toHaveValue("Open");
          expect(await creation.created()).toEqual([]);
        });

        const retried = await test.step("When the editor explicitly retries after the failure is removed", async () =>
          web.answerTo<Created>("POST", "tickets", () => newTicket.create.click()));

        await test.step("Then exactly one Ticket is created with the original input", async () => {
          const { id } = accepted(retried, 201);
          await expect(page).toHaveURL(/\/work\/tickets$/);
          expect(await creation.created()).toEqual([
            expect.objectContaining({ id, title: creation.title, status: "Open" }),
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
      const creation = await test.step("Given an editor has entered a valid new Ticket", async () =>
        prepareCreation(taskmigo));

      const committedIds: string[] = [];
      await test.step("When the server creates the Ticket but the response is lost", async () => {
        await creation.intercept(async (route) => {
          committedIds.push(await commit(route));
          await route.abort("connectionreset");
        });
        try {
          await newTicket.create.click();
          await expect(page.getByText("Unable to create ticket", { exact: true })).toBeVisible();
          await expect(newTicket.create).toBeEnabled();
        } finally {
          await creation.stopIntercepting();
        }
      });

      await test.step("Then the editor is not shown a false success and the server has one Ticket", async () => {
        expect(committedIds).toHaveLength(1);
        await expect(page).toHaveURL(/\/work\/tickets\/new$/);
        await expect(newTicket.title).toHaveValue(creation.title);
        expect(await creation.created()).toEqual([
          expect.objectContaining({ id: committedIds[0], title: creation.title }),
        ]);
      });

      await test.step("When the editor reloads and opens the Ticket list without repeating the write", async () => {
        await page.reload();
        await expect(page.getByRole("heading", { name: "Create ticket", exact: true })).toBeVisible();
        await page.getByRole("link", { name: "Cancel", exact: true }).click();
        await web.tickets.search(creation.title);
      });

      await test.step("Then the new execution realm reads the already committed Ticket", async () => {
        await page.getByRole("link", { name: creation.title, exact: true }).click();
        await expect(web.ticket.heading(creation.title)).toBeVisible();
        await expect(page).toHaveURL(new RegExp(`/work/tickets/${committedIds[0]}$`));
        expect(await creation.created()).toEqual([
          expect.objectContaining({ id: committedIds[0], title: creation.title }),
        ]);
      });
    },
  );

  test(
    "recovers a committed Ticket after reload during a pending creation",
    { annotation: { type: "requirement", description: "TICKET-UI-0002" } },
    async ({ taskmigo }) => {
      const { page, context, web } = taskmigo;
      const creation = await test.step("Given an editor has entered a valid new Ticket", async () =>
        prepareCreation(taskmigo));

      const { promise: held, resolve: release } = Promise.withResolvers<void>();
      const committedIds: string[] = [];

      try {
        await test.step("When the server commits creation but the reply is held during a reload", async () => {
          await creation.intercept(async (route) => {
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
          await web.tickets.search(creation.title);
          await page.getByRole("link", { name: creation.title, exact: true }).click();
          await expect(web.ticket.heading(creation.title)).toBeVisible();
          await expect(page).toHaveURL(new RegExp(`/work/tickets/${committedIds[0]}$`));
          expect(await creation.created()).toEqual([
            expect.objectContaining({ id: committedIds[0], title: creation.title }),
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
      const creation = await test.step("Given an editor has entered a valid new Ticket", async () =>
        prepareCreation(taskmigo));

      const { promise: held, resolve: release } = Promise.withResolvers<void>();
      let submissions = 0;

      try {
        await test.step("When the editor double-clicks Create while the request is held", async () => {
          await creation.intercept(async (route) => {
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
          const answer = await web.answerTo<Created>("POST", "tickets", async () => release());
          const { id } = accepted(answer, 201);
          await expect(page).toHaveURL(/\/work\/tickets$/);
          expect(await creation.created()).toEqual([expect.objectContaining({ id, title: creation.title })]);
          expect(submissions).toBe(1);
        });
      } finally {
        release();
        await creation.stopIntercepting();
      }
    },
  );
});
