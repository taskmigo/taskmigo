import { expect, test } from "#/sdk";

test.describe("Statement playground", () => {
  test(
    "predicts what a draft does to a stored Ticket, changes nobody's access and stores the draft on request",
    {
      annotation: [
        { type: "requirement", description: "AUTHORIZATION-FR-0010" },
        { type: "requirement", description: "AUTHORIZATION-FR-0011" },
        { type: "requirement", description: "AUTHORIZATION-UI-0003" },
        { type: "issue", description: "https://github.com/taskmigo/taskmigo/issues/633" },
      ],
    },
    async ({ taskmigo }) => {
      test.setTimeout(90_000);
      const { page, api } = taskmigo;
      const key = "playground_" + crypto.randomUUID().replaceAll("-", "");
      const code = key + "_deny";
      const url = (path: string) => new URL("v0/" + path, api.browserApiBaseUrl).href;
      const headers = { Origin: new URL(api.browserApiBaseUrl).origin, "Content-Type": "application/json" };
      let statementId: string | undefined;

      try {
        const { username, ticketId } = await test.step("Given a Ticket that the manager may edit", async () => {
          const signedIn = await taskmigo.signIn();
          const createdType = await api.request.post(url("ticket-types"), {
            headers,
            data: { key, name: key, fields: [] },
          });
          expect(createdType.status()).toBe(201);
          const { data: type } = await createdType.json();
          const created = await api.request.post(url("tickets"), {
            headers,
            data: {
              ticketTypeId: type.id,
              expectedTemplateVersionId: type.currentTemplate.id,
              title: key,
              status: "Open",
            },
          });
          expect(created.status()).toBe(201);
          return { username: signedIn, ticketId: (await created.json()).data.id };
        });

        await test.step("When the manager tests a Deny with that Ticket", async () => {
          await page.goto("/access/rules");
          await page.getByRole("link", { name: "Statement playground" }).click();
          await page.getByRole("combobox", { name: "Method" }).click();
          await page.getByRole("option", { name: "PATCH", exact: true }).click();
          await page.getByRole("textbox", { name: "API path" }).fill("/api/v0/tickets/.*");
          await page.getByRole("textbox", { name: "Condition" }).fill(`contains(object.title, "${key}")`);
          await page.getByRole("button", { name: "Fill from a Ticket" }).click();
          const picker = page.getByRole("dialog");
          await picker.getByLabel("Search by title").fill(key);
          await picker.getByRole("button", { name: new RegExp(key) }).click();
          await expect(picker).toBeHidden();

          const json = page.getByRole("textbox", { name: "JSON of Input 1" });
          await expect(json).toContainText(ticketId);
          // The name shown behind a User's identifier is not part of the JSON.
          const lines = json.locator(".cm-line");
          const source = await lines.evaluateAll((elements) =>
            elements.map((element) => {
              const line = element.cloneNode(true) as Element;
              for (const hint of line.querySelectorAll(".x-code-hint")) hint.remove();
              return line.textContent;
            }),
          );
          const input = JSON.parse(source.join("\n"));
          expect(input.object).toMatchObject({ title: key, status: "Open" });
          await json.fill(JSON.stringify({ ...input, user: username }));
          await page.getByRole("button", { name: "Run all" }).click();
        });

        await test.step("Then the page shows the decision before and after the draft", async () => {
          await expect(page.getByRole("row", { name: /^Input 1/ })).toHaveText(/^Input 1AllowedNot allowed$/);
          await expect(page.getByRole("row", { name: /^Draft Statement/ })).toContainText("Decides the result");
        });

        await test.step("When the manager creates the Statement without a Role", async () => {
          await page.getByRole("button", { name: "Create Statement" }).click();
          const dialog = page.getByRole("dialog", { name: "Create Statement" });
          await dialog.getByRole("textbox", { name: "Code" }).fill(code);
          const response = page.waitForResponse((candidate) =>
            candidate.url().endsWith("/statement-playground/statements"),
          );
          await dialog.getByRole("button", { name: "Create", exact: true }).click();
          statementId = (await (await response).json()).data.id;
          await expect(page.getByText(`Statement ${code} was created.`)).toBeVisible();
        });

        await test.step("Then the Statement is stored and the manager can still edit the Ticket", async () => {
          const filterBy = "object.code == " + JSON.stringify(code);
          const stored = await api.request.get(url("statements"), { params: { filterBy } });
          expect((await stored.json()).data).toMatchObject([{ id: statementId, effect: "DENY", scope: "OBJECT" }]);
          const edited = await api.request.patch(url("tickets/" + ticketId), { headers, data: { status: "Done" } });
          expect(edited.status()).toBe(200);
        });
      } finally {
        if (statementId) {
          expect.soft((await api.request.delete(url("statements/" + statementId), { headers })).ok()).toBe(true);
        }
      }
    },
  );
});
