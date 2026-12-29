import type { Dialog } from "@playwright/test";

import { accepted, expect, test, type Created } from "#/sdk";
import { tasks } from "#/fixtures/tickets.ts";

test.describe("Creation and editing", () => {
  test(
    "creates and edits a Ticket through the deployed workspace",
    {
      annotation: [
        { type: "requirement", description: "TICKET-FR-0004" },
        { type: "requirement", description: "TICKET-FR-0006" },
        { type: "requirement", description: "TICKET-UI-0002" },
        { type: "requirement", description: "TICKET-UI-0004" },
        { type: "requirement", description: "TICKET-UI-0003" },
        { type: "requirement", description: "WORKSPACE-AC-0001" },
        { type: "requirement", description: "WORKSPACE-UI-0007" },
        { type: "testcase", description: "TICKET-SCREENS-TC-0010:Rr4LfnrG" },
        { type: "testcase", description: "TICKET-SCREENS-TC-0035:0rNwGdNP" },
      ],
    },
    async ({ taskmigo }) => {
      const { page, api, data, web } = taskmigo;
      const { newTicket, ticket } = web;
      const { title: original } = data.values(tasks).tickets.laptop;
      const changed = original + " updated";

      await test.step("Given an authenticated Ticket editor", async () => {
        await taskmigo.signIn();
      });

      const created = await test.step("When the editor creates a Ticket", async () => {
        await newTicket.fill("Task", original);
        await newTicket.editMarkdown();
        await newTicket.description.fill("Original description\n\n| Item |\n| --- |\n| First |");
        await page.getByRole("button", { name: "Visual", exact: true }).click();
        await page.locator("[data-markdown-input] td").click();
        await page.keyboard.press("End");
        await page.keyboard.type(" entry");

        return web.answerTo<Created>("POST", "tickets", () => newTicket.create.click());
      });

      const { path, detailUrl } = await test.step("Then the created Ticket is available in the workspace", async () => {
        const { id } = accepted(created, 201);
        await expect(page).toHaveURL(/\/work\/tickets$/);
        await web.tickets.search(original);
        await page.getByRole("link", { name: original, exact: true }).click();
        await expect(ticket.heading(original)).toBeVisible();
        await expect(ticket.breadcrumb).toContainText(original);
        await expect(ticket.edit).toBeVisible();
        await expect(ticket.title).toHaveCount(0);
        await expect(ticket.save).toHaveCount(0);
        await expect(page.getByRole("group", { name: "Markdown formatting" })).toHaveCount(0);
        await expect(page.getByRole("region", { name: "Ticket description" })).toContainText("Original description");
        await expect(page.getByRole("region", { name: "Ticket description" }).locator("td")).toHaveText("First entry");

        return { path: `tickets/${id}`, detailUrl: page.url() };
      });

      await test.step("When the editor cancels an unsaved title change", async () => {
        await ticket.edit.click();
        await ticket.title.fill("Cancelled title");
        await expect(ticket.breadcrumb).toContainText(original);
        await ticket.cancel.click();
      });

      await test.step("Then the original title is still displayed", async () => {
        await expect(ticket.heading(original)).toBeVisible();
        await expect(ticket.title).toHaveCount(0);
      });

      await test.step("When the editor goes back in the browser with an unsaved title", async () => {
        await ticket.edit.click();
        await ticket.title.fill("Forgotten title");
        await page.goBack();
      });

      const leaving = page.getByRole("alertdialog", { name: "Leave without saving?" });

      await test.step("Then the editor can stay with the entered title", async () => {
        await leaving.getByRole("button", { name: "Keep editing" }).click();
        await expect(page).toHaveURL(detailUrl);
        await expect(ticket.title).toHaveValue("Forgotten title");
      });

      // The browser asks with its own prompt here. Playwright cannot press the browser's Refresh button or its keys, but
      // they lead to the same reload.
      const interruptions = {
        "reloads the page": () => page.evaluate(() => location.reload()),
        "enters the same address again": () => page.goto(detailUrl).catch(() => null),
        "enters another address": () => page.goto("/team/people").catch(() => null),
      };

      for (const [action, leave] of Object.entries(interruptions)) {
        const prompt = await test.step(`When the editor ${action} and chooses to stay`, async () => {
          const [prompt] = await Promise.all([
            page.waitForEvent("dialog").then(async (dialog) => {
              await dialog.dismiss();
              return dialog.type();
            }),
            leave(),
          ]);
          return prompt;
        });

        await test.step(`Then the browser asked before the editor ${action}, and the entered title is kept`, async () => {
          expect(prompt).toBe("beforeunload");
          await expect(page).toHaveURL(detailUrl);
          await expect(ticket.title).toHaveValue("Forgotten title");
        });
      }

      await test.step("When the editor reloads the page and agrees to leave", async () => {
        page.once("dialog", (dialog) => dialog.accept());
        await page.reload();
      });

      await test.step("Then the stored title is displayed and another reload does not ask", async () => {
        await expect(ticket.heading(original)).toBeVisible();
        await expect(ticket.title).toHaveCount(0);
        let asked = false;
        const notice = (dialog: Dialog) => {
          asked = true;
          return dialog.accept();
        };
        page.on("dialog", notice);
        await page.reload();
        page.off("dialog", notice);
        expect(asked).toBe(false);
      });

      await test.step("When the editor changes the title again, goes back and discards the change", async () => {
        await ticket.edit.click();
        await ticket.title.fill("Forgotten title");
        await page.goBack();
        await leaving.getByRole("button", { name: "Discard changes" }).click();
      });

      await test.step("Then the list opens and the stored title is unchanged", async () => {
        await expect(page).toHaveURL(/\/work\/tickets(\?|$)/);
        await page.goto(detailUrl);
        await expect(ticket.heading(original)).toBeVisible();
      });

      const updated =
        await test.step("When the editor changes the title and clears the optional description", async () => {
          await ticket.edit.click();
          await expect(page.locator("[data-markdown-input] td")).toHaveText("First entry");
          await ticket.title.fill(changed);
          await ticket.editMarkdown();
          await ticket.description.fill("");

          return web.answerTo("PATCH", path, () => ticket.save.click());
        });

      await test.step("Then the updated Ticket is displayed", async () => {
        accepted(updated);
        expect(updated.sent).toEqual({ title: changed, customFields: { description: null } });
        await expect(ticket.heading(changed)).toBeVisible();
        await expect(ticket.breadcrumb).toContainText(changed);
        await expect(ticket.title).toHaveCount(0);
      });

      const rejected = await test.step("When a cross-origin mutation is attempted", async () =>
        api.send("PATCH", path, { origin: "https://attacker.example", data: { title: "Unauthorized change" } }));

      await test.step("Then the unauthorized mutation is rejected and saved values remain intact", async () => {
        expect(rejected.status).toBe(403);
        await page.goto(detailUrl);
        await expect(ticket.heading(changed)).toBeVisible();
        await ticket.edit.click();
        await expect(ticket.status).toHaveValue("Open");
        await ticket.editMarkdown();
        await expect(ticket.description).toHaveValue("");
      });
    },
  );
});
