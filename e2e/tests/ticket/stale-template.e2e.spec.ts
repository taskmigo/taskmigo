import { expect, test } from "#/sdk";

test.describe("Stale creation", () => {
  test(
    "rejects a stale create form without losing its input or creating a Ticket",
    {
      annotation: [
        { type: "requirement", description: "TICKET-AC-0002" },
        { type: "requirement", description: "TICKET-UI-0002" },
        { type: "testcase", description: "TICKET-SCREENS-TC-0014:drh-iTge" },
      ],
    },
    async ({ taskmigo }) => {
      const { page, api } = taskmigo;
      const key = "stale_" + crypto.randomUUID().replaceAll("-", "_");
      const title = "Stale ticket " + key;
      const typesUrl = new URL("v0/ticket-types", api.browserApiBaseUrl).href;
      const ticketsUrl = new URL("v0/tickets", api.browserApiBaseUrl).href;
      const headers = { Origin: new URL(api.browserApiBaseUrl).origin, "Content-Type": "application/json" };

      const type = await test.step("Given an editor has filled a form for the current Template", async () => {
        await taskmigo.signIn();
        const created = await api.request.post(typesUrl, {
          headers,
          data: { key, name: key, fields: [] },
        });
        expect(created.status()).toBe(201);
        const { data } = await created.json();

        await page.goto("/work/tickets/new");
        await page.getByLabel("Ticket type").click();
        await page.getByRole("option", { name: key, exact: true }).click();
        await page.getByLabel("Title", { exact: true }).fill(title);
        await page.getByLabel("Status", { exact: true }).fill("Open");
        await expect(page.getByRole("button", { name: "Create ticket" })).toBeEnabled();
        return data;
      });

      const replacement = await test.step("When a newer Template becomes active", async () => {
        const response = await api.request.post(typesUrl + "/" + type.id + "/templates", {
          headers,
          data: { expectedTemplateVersionId: type.currentTemplate.id, fields: [] },
        });
        expect(response.status()).toBe(201);
        const { data } = await response.json();
        expect(data).toMatchObject({ version: 2, status: "ACTIVE" });
        expect(data.id).not.toBe(type.currentTemplate.id);
        return data;
      });

      const rejected = await test.step("And the editor submits the unchanged form", async () => {
        const [response] = await Promise.all([
          page.waitForResponse((response) => response.request().method() === "POST" && response.url() === ticketsUrl),
          page.getByRole("button", { name: "Create ticket" }).click(),
        ]);
        return response;
      });

      await test.step("Then creation fails without silently substituting the new Template", async () => {
        expect(rejected.request().postDataJSON()).toMatchObject({
          ticketTypeId: type.id,
          expectedTemplateVersionId: type.currentTemplate.id,
          title,
          status: "Open",
        });
        expect(rejected.status()).toBe(409);
        expect(await rejected.json()).toMatchObject({
          success: false,
          statusCode: 409,
          error: { code: "DOMAIN_CONFLICT" },
          data: null,
        });
        await expect(page.getByText("Unable to create ticket", { exact: true })).toBeVisible();
        await expect(page).toHaveURL(/\/work\/tickets\/new$/);
        await expect(page.getByLabel("Title", { exact: true })).toHaveValue(title);
        await expect(page.getByLabel("Status", { exact: true })).toHaveValue("Open");
        await expect(page.getByRole("button", { name: "Create ticket" })).toBeEnabled();

        const tickets = await api.request.get(ticketsUrl, { params: { ticketTypeId: type.id } });
        expect(tickets.status()).toBe(200);
        expect((await tickets.json()).data).toEqual([]);
        const current = await api.request.get(typesUrl + "/" + type.id);
        expect(current.status()).toBe(200);
        expect((await current.json()).data.currentTemplate).toEqual(replacement);
      });
    },
  );
});
