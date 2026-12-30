import type { Route } from "@playwright/test";

import { expect, test, type Taskmigo } from "#/sdk";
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

test.describe("Submission recovery", { tag: "@feature/tickets" }, () => {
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
        await expect(page).toHaveURL(/\/org\/default\/tickets\/new$/);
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
        await expect(page).toHaveURL(new RegExp(`/org/default/tickets/${committedIds[0]}$`));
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
          await expect(page).toHaveURL(new RegExp(`/org/default/tickets/${committedIds[0]}$`));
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
});
