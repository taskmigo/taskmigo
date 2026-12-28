import { expect, test } from "#/sdk";

test.describe("Discussions", () => {
  test(
    "keeps a discussion and its comment for the next visit",
    {
      annotation: [
        { type: "requirement", description: "TICKET-FR-0008" },
        { type: "requirement", description: "TICKET-FR-0009" },
        { type: "requirement", description: "TICKET-UI-0006" },
        { type: "requirement", description: "TICKET-UI-0007" },
        { type: "testcase", description: "TICKET-SCREENS-TC-0087:DmTMa_xZ" },
      ],
    },
    async ({ taskmigo }) => {
      const { api, page } = taskmigo;
      const topic = "Root cause " + crypto.randomUUID();
      const typesUrl = new URL("v0/ticket-types", api.browserApiBaseUrl).href;
      const ticketsUrl = new URL("v0/tickets", api.browserApiBaseUrl).href;
      const headers = { Origin: new URL(api.browserApiBaseUrl).origin, "Content-Type": "application/json" };
      const comments = page.getByRole("region", { name: "Comments" }).getByRole("article");

      await test.step("Given an open Ticket without discussions", async () => {
        await taskmigo.signIn();
        const types = await api.request.get(typesUrl);
        expect(types.status()).toBe(200);
        const type = (await types.json()).data.find((item: { key: string }) => item.key === "task");
        const created = await api.request.post(ticketsUrl, {
          headers,
          data: { ticketTypeId: type.id, title: "Discussed " + topic, status: "Open" },
        });
        expect(created.status()).toBe(201);
        await page.goto("/work/tickets/" + (await created.json()).data.id);
        await expect(page.getByText("No discussions yet")).toBeVisible();
      });

      await test.step("When the user starts a discussion and comments in it", async () => {
        await page.getByRole("button", { name: "New discussion", exact: true }).click();
        await page.getByLabel("Title", { exact: true }).fill(topic);
        await page.getByRole("button", { name: "Markdown", exact: true }).click();
        await page.getByLabel("Description", { exact: true }).fill("Seen **twice** today");
        await page.getByRole("button", { name: "Create discussion", exact: true }).click();
        await expect(page.getByRole("heading", { name: topic, exact: true })).toBeVisible();
        await page.getByRole("button", { name: "Write a comment", exact: true }).click();
        await page.getByRole("button", { name: "Markdown", exact: true }).click();
        await page.getByLabel("Add a comment", { exact: true }).fill("Restarted the gateway");
        await page.getByRole("button", { name: "Comment", exact: true }).click();
        await expect(comments).toHaveCount(1);
      });

      await test.step("Then both are there after the page is loaded again", async () => {
        await page.reload();
        const row = page.getByRole("button", { name: topic });
        await expect(row).toContainText("1 comment");
        await row.click();
        await expect(page.getByText("Seen twice today")).toBeVisible();
        await expect(comments).toHaveCount(1);
        await expect(comments).toContainText("Restarted the gateway");
      });

      await test.step("When the user edits the comment", async () => {
        await comments.getByRole("button", { name: "Edit", exact: true }).click();
        await page.getByRole("button", { name: "Markdown", exact: true }).click();
        await page.getByRole("textbox", { name: "Edit comment", exact: true }).fill("Restarted both gateways");
        await page.getByRole("button", { name: "Save", exact: true }).click();
        await expect(comments).toContainText("Restarted both gateways");
      });

      await test.step("Then its history shows the earlier text", async () => {
        await comments.getByRole("button", { name: /^Edited .* Show revision history$/ }).click();
        const history = page.getByRole("dialog", { name: "Revision history" });
        await expect(history).toContainText("Restarted the gateway");
        await page.keyboard.press("Escape");
        await expect(history).toBeHidden();
      });

      await test.step("And the deleted comment leaves a tombstone until it is restored", async () => {
        await comments.getByRole("button", { name: "Delete", exact: true }).click();
        await page.getByRole("button", { name: "Delete comment", exact: true }).click();
        await expect(comments).toContainText("This comment was deleted.");
        await page.reload();
        await page.getByRole("button", { name: topic }).click();
        await expect(comments).toContainText("This comment was deleted.");
        await expect(page.getByText("Restarted both gateways")).toHaveCount(0);
        await comments.getByRole("button", { name: "Restore", exact: true }).click();
        await expect(comments).toContainText("Restarted both gateways");
      });
    },
  );
});
