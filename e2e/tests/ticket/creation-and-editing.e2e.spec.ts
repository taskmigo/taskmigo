import type { Dialog } from "@playwright/test";

import { expect, test } from "#/sdk";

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
      const page = taskmigo.page;
      const original = "Ticket editing E2E " + Date.now();
      const changed = original + " updated";

      await test.step("Given an authenticated Ticket editor", async () => {
        await taskmigo.signIn();
      });

      const created = await test.step("When the editor creates a Ticket", async () => {
        await page.goto("/work/tickets/new");
        await page.getByLabel("Ticket type").click();
        await page.getByRole("option", { name: "Task", exact: true }).click();
        await page.getByLabel("Title", { exact: true }).fill(original);
        await page.getByLabel("Status", { exact: true }).fill("Open");
        await page.getByRole("button", { name: "Markdown", exact: true }).click();
        await page
          .getByLabel("Description", { exact: true })
          .fill("Original description\n\n| Item |\n| --- |\n| First |");
        await page.getByRole("button", { name: "Visual", exact: true }).click();
        await page.locator("[data-markdown-input] td").click();
        await page.keyboard.press("End");
        await page.keyboard.type(" entry");

        const [created] = await Promise.all([
          page.waitForResponse(
            (response) =>
              response.request().method() === "POST" && new URL(response.url()).pathname === "/api/bff/v0/tickets",
          ),
          page.getByRole("button", { name: "Create ticket" }).click(),
        ]);
        return created;
      });

      const detailUrl = await test.step("Then the created Ticket is available in the workspace", async () => {
        expect(created.status()).toBe(201);
        await expect(page).toHaveURL(/\/work\/tickets$/);
        await page.getByRole("button", { name: "Filter", exact: true }).click();
        await page.getByLabel("Search by title").fill(original);
        await page.getByRole("button", { name: "Apply filters" }).click();
        await page.getByRole("link", { name: original, exact: true }).click();
        await expect(page.getByRole("heading", { name: original })).toBeVisible();
        await expect(page.getByRole("navigation", { name: "breadcrumb" })).toContainText(original);
        await expect(page.getByRole("button", { name: "Edit ticket" })).toBeVisible();
        await expect(page.getByLabel("Title", { exact: true })).toHaveCount(0);
        await expect(page.getByRole("button", { name: "Save changes" })).toHaveCount(0);
        await expect(page.getByRole("group", { name: "Markdown formatting" })).toHaveCount(0);
        await expect(page.getByRole("region", { name: "Ticket description" })).toContainText("Original description");
        await expect(page.getByRole("region", { name: "Ticket description" }).locator("td")).toHaveText("First entry");
        return page.url();
      });

      await test.step("When the editor cancels an unsaved title change", async () => {
        await page.getByRole("button", { name: "Edit ticket" }).click();
        await page.getByLabel("Title", { exact: true }).fill("Cancelled title");
        await expect(page.getByRole("navigation", { name: "breadcrumb" })).toContainText(original);
        await page.getByRole("button", { name: "Cancel" }).click();
      });

      await test.step("Then the original title is still displayed", async () => {
        await expect(page.getByRole("heading", { name: original })).toBeVisible();
        await expect(page.getByLabel("Title", { exact: true })).toHaveCount(0);
      });

      await test.step("When the editor goes back in the browser with an unsaved title", async () => {
        await page.getByRole("button", { name: "Edit ticket" }).click();
        await page.getByLabel("Title", { exact: true }).fill("Forgotten title");
        await page.goBack();
      });

      const leaving = page.getByRole("alertdialog", { name: "Leave without saving?" });

      await test.step("Then the editor can stay with the entered title", async () => {
        await leaving.getByRole("button", { name: "Keep editing" }).click();
        await expect(page).toHaveURL(detailUrl);
        await expect(page.getByLabel("Title", { exact: true })).toHaveValue("Forgotten title");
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
          await expect(page.getByLabel("Title", { exact: true })).toHaveValue("Forgotten title");
        });
      }

      await test.step("When the editor reloads the page and agrees to leave", async () => {
        page.once("dialog", (dialog) => dialog.accept());
        await page.reload();
      });

      await test.step("Then the stored title is displayed and another reload does not ask", async () => {
        await expect(page.getByRole("heading", { name: original })).toBeVisible();
        await expect(page.getByLabel("Title", { exact: true })).toHaveCount(0);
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
        await page.getByRole("button", { name: "Edit ticket" }).click();
        await page.getByLabel("Title", { exact: true }).fill("Forgotten title");
        await page.goBack();
        await leaving.getByRole("button", { name: "Discard changes" }).click();
      });

      await test.step("Then the list opens and the stored title is unchanged", async () => {
        await expect(page).toHaveURL(/\/work\/tickets(\?|$)/);
        await page.goto(detailUrl);
        await expect(page.getByRole("heading", { name: original })).toBeVisible();
      });

      const updated =
        await test.step("When the editor changes the title and clears the optional description", async () => {
          await page.getByRole("button", { name: "Edit ticket" }).click();
          await expect(page.locator("[data-markdown-input] td")).toHaveText("First entry");
          await page.getByLabel("Title", { exact: true }).fill(changed);
          await page.getByRole("button", { name: "Markdown", exact: true }).click();
          await page.getByLabel("Description", { exact: true }).fill("");
          const [updated] = await Promise.all([
            page.waitForResponse(
              (response) => response.request().method() === "PATCH" && response.url().includes("/api/bff/v0/tickets/"),
            ),
            page.getByRole("button", { name: "Save changes" }).click(),
          ]);
          return updated;
        });

      await test.step("Then the updated Ticket is displayed", async () => {
        expect(updated.status()).toBe(200);
        expect(updated.request().postDataJSON()).toEqual({ title: changed, customFields: { description: null } });
        await expect(page.getByRole("heading", { name: changed })).toBeVisible();
        await expect(page.getByRole("navigation", { name: "breadcrumb" })).toContainText(changed);
        await expect(page.getByLabel("Title", { exact: true })).toHaveCount(0);
      });

      const rejected = await test.step("When a cross-origin mutation is attempted", async () => {
        const rejected = await taskmigo.api.request.patch(updated.url(), {
          headers: { Origin: "https://attacker.example", "Content-Type": "application/json" },
          data: { title: "Unauthorized change" },
        });
        return rejected;
      });

      await test.step("Then the unauthorized mutation is rejected and saved values remain intact", async () => {
        expect(rejected.status()).toBe(403);
        await page.goto(detailUrl);
        await expect(page.getByRole("heading", { name: changed })).toBeVisible();
        await page.getByRole("button", { name: "Edit ticket" }).click();
        await expect(page.getByLabel("Status", { exact: true })).toHaveValue("Open");
        await page.getByRole("button", { name: "Markdown", exact: true }).click();
        await expect(page.getByLabel("Description", { exact: true })).toHaveValue("");
      });
    },
  );
});
