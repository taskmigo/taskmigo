import { expect, test } from "#/sdk";

// The mail server and the last test belong to the whole installation, as does the limit on tests.
test.describe("Test email", { tag: "@feature/email", lock: "-exclusive-" }, () => {
  test(
    "saves a mail server and sends a test that arrives",
    {
      annotation: [
        { type: "testcase", description: "EMAIL-PAGE-TC-0035:fzk961qx" },
        { type: "requirement", description: "EMAIL-UI-0001" },
        { type: "requirement", description: "EMAIL-UI-0002" },
        { type: "requirement", description: "EMAIL-FR-0003" },
      ],
    },
    async ({ taskmigo, cluster }) => {
      const { page, data } = taskmigo;
      const recipient = `inbox-${data.scenarioCode}@taskmigo.test`;

      await test.step("Given a System Operator on the Email page", async () => {
        await taskmigo.signIn();
        await page.goto("/instance/settings/email");
        await expect(page.getByRole("heading", { name: "Email", exact: true })).toBeVisible();
      });

      await test.step("When they save the mail server", async () => {
        await page.getByLabel("Host").fill("mailpit");
        await page.getByLabel("Port", { exact: true }).fill("1025");
        await page.getByLabel("User name").fill("taskmigo");
        // A repeated run finds the saved password.
        const replace = page.getByRole("button", { name: "Replace" });
        if (await replace.isVisible()) {
          await replace.click();
        }
        await page.getByLabel("Password", { exact: true }).fill("taskmigo");
        await page.getByLabel("Sender name").fill("Taskmigo");
        await page.getByLabel("Sender email address").fill("no-reply@taskmigo.test");
        await page.getByRole("button", { name: "Save", exact: true }).click();
        await expect(page.getByText("Saved. The next email uses these settings.")).toBeVisible();
      });

      await test.step("And send a test to an address", async () => {
        await page.getByLabel("Send a test email to").fill(recipient);
        await page.getByRole("button", { name: "Send test email" }).click();
      });

      await test.step("Then it becomes Sent and is in that inbox", async () => {
        // First wait for the test of this run: until it is read, the page shows the result of an earlier attempt.
        await expect(page.getByText(`To ${recipient}`)).toBeVisible();
        await expect(
          page.getByText("The server accepted the message. Check the inbox; arrival is not guaranteed."),
        ).toBeVisible({ timeout: 60_000 });
        expect(await cluster.inbox(recipient)).toBe(1);
      });
    },
  );
});
