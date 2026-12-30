import { expect, test } from "#/sdk";
import { repairs } from "#/fixtures/tickets.ts";

test.describe("Statement playground", { tag: ["@feature/access", "@feature/tickets"] }, () => {
  test(
    "predicts what a draft does to a stored Ticket, changes nobody's access and stores the draft on request",
    {
      annotation: [
        { type: "requirement", description: "AUTHORIZATION-FR-0010" },
        { type: "requirement", description: "AUTHORIZATION-FR-0011" },
        { type: "requirement", description: "AUTHORIZATION-UI-0003" },
      ],
    },
    async ({ taskmigo }) => {
      const { page, api, data, web } = taskmigo;
      const code = `deny_${data.scenarioCode}`;
      let statementId: string | undefined;

      try {
        const { username, ticketId, title } = await test.step("Given a Ticket that the manager may edit", async () => {
          const signedIn = await taskmigo.signIn();
          const { id, title } = (await data.load(repairs)).tickets.projector;

          return { username: signedIn, ticketId: id, title };
        });

        await test.step("When the manager tests a Deny with that Ticket", async () => {
          await page.goto("/instance/access-rules");
          await page.getByRole("link", { name: "Statement playground" }).click();
          await page.getByRole("combobox", { name: "Method" }).click();
          await page.getByRole("option", { name: "PATCH", exact: true }).click();
          await page.getByRole("textbox", { name: "API path" }).fill("/api/v0/tickets/.*");
          await page.getByRole("textbox", { name: "Condition" }).fill(`contains(object.title, "${title}")`);
          const json = page.getByRole("textbox", { name: "JSON of Input 1" });
          const fillFor = async (user: string | { username: string }) => {
            await json.fill(JSON.stringify({ user, request: "PATCH /api/v0/tickets/t-1" }));
            await page.getByRole("button", { name: "Fill from a Ticket" }).click();
            const picker = page.getByRole("dialog");
            await picker.getByLabel("Search by title").fill(title);
            await picker.getByRole("button", { name: new RegExp(title) }).click();
            await expect(picker).toBeHidden();
            await expect(json).toContainText(ticketId);
            await page.getByRole("button", { name: "Run all" }).click();
          };

          // A made-up User without Roles may do nothing.
          await fillFor({ username: "nobody.yet" });
          await expect(json).toContainText('"username": "nobody.yet"');
          await expect(page.getByRole("row", { name: /^Input 1/ })).toHaveText(/^Input 1Not allowedNot allowed$/);
          await fillFor(username);
        });

        await test.step("Then the page shows the decision before and after the draft", async () => {
          await expect(page.getByRole("row", { name: /^Input 1/ })).toHaveText(/^Input 1AllowedNot allowed$/);
          await expect(page.getByRole("row", { name: /^Draft Statement/ })).toContainText("Decides the result");
        });

        await test.step("When the manager creates the Statement without a Role", async () => {
          await page.getByRole("button", { name: "Create Statement" }).click();
          const dialog = page.getByRole("dialog", { name: "Create Statement" });
          await dialog.getByRole("textbox", { name: "Code" }).fill(code);
          const created = await web.answerTo<{ id: string }>("POST", "statement-playground/statements", () =>
            dialog.getByRole("button", { name: "Create", exact: true }).click(),
          );
          statementId = created.body.data.id;
          await expect(page.getByText(`Statement ${code} was created.`)).toBeVisible();
        });

        await test.step("Then the Statement is stored and the manager can still edit the Ticket", async () => {
          const filterBy = `object.code == "${code}"`;
          expect(await api.get("statements", { filterBy })).toMatchObject([
            { id: statementId, effect: "DENY", scope: "OBJECT" },
          ]);
          await api.patch(`tickets/${ticketId}`, { status: "Done" });
        });
      } finally {
        if (statementId) {
          expect.soft(await api.send("DELETE", `statements/${statementId}`)).toMatchObject({ status: 200 });
        }
      }
    },
  );
});
