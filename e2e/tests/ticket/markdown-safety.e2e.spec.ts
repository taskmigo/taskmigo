import { expect, test } from "#/sdk";

test.describe("Markdown safety", () => {
  test(
    "renders untrusted descriptions as inert content without automatic remote image requests",
    { annotation: { type: "requirement", description: "TICKET-UI-0003" } },
    async ({ taskmigo }) => {
      test.setTimeout(90_000);
      const { api, page, context } = taskmigo;
      const title = "Markdown safety " + crypto.randomUUID();
      const imageUrl = "https://e2e-image.invalid/" + crypto.randomUUID() + ".png";
      const description = [
        "**Safe content**",
        '<span data-e2e-raw-html="true">Raw HTML marker</span>',
        "<script>document.title = 'Unexpected script execution'</script>",
        "[Unsafe link](javascript:void%280%29)",
        "[Safe local link](/work/tickets)",
        "![Remote image reference](" + imageUrl + ")",
      ].join("\n\n");
      const typesUrl = new URL("v0/ticket-types", api.browserApiBaseUrl).href;
      const ticketsUrl = new URL("v0/tickets", api.browserApiBaseUrl).href;
      const headers = { Origin: new URL(api.browserApiBaseUrl).origin, "Content-Type": "application/json" };

      const id = await test.step("Given a persisted Ticket containing untrusted Markdown", async () => {
        await taskmigo.signIn();
        const types = await api.request.get(typesUrl);
        expect(types.status()).toBe(200);
        const type = (await types.json()).data.find((item: { key: string }) => item.key === "task");
        expect(type).toBeDefined();
        const created = await api.request.post(ticketsUrl, {
          headers,
          data: {
            ticketTypeId: type.id,
            expectedTemplateVersionId: type.currentTemplate.id,
            title,
            status: "Open",
            customFields: { description },
          },
        });
        expect(created.status()).toBe(201);
        const { data } = await created.json();
        const read = await api.request.get(ticketsUrl + "/" + data.id);
        expect(read.status()).toBe(200);
        expect((await read.json()).data.ticket.customFields.description).toBe(description);
        return data.id;
      });

      let imageRequests = 0;
      await context.route(imageUrl, async (route) => {
        imageRequests++;
        await route.abort();
      });
      try {
        await test.step("When the user opens the read-only Ticket", async () => {
          await page.goto("/work/tickets/" + id);
          await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
        });

        await test.step("Then formatting is readable and untrusted content cannot execute or fetch images", async () => {
          const content = page.getByRole("region", { name: "Ticket description" });
          await expect(content.getByText("Safe content", { exact: true })).toBeVisible();
          await expect(content).toContainText('<span data-e2e-raw-html="true">Raw HTML marker</span>');
          await expect(content).toContainText("<script>");
          await expect(content.locator("[data-e2e-raw-html], script, img")).toHaveCount(0);
          await expect(page).not.toHaveTitle("Unexpected script execution");
          await expect(content.getByText("Unsafe link", { exact: true })).toBeVisible();
          await expect(content.getByRole("link", { name: "Unsafe link" })).toHaveCount(0);
          await expect(content.getByRole("link", { name: "Safe local link" })).toHaveAttribute("href", "/work/tickets");
          await expect(content.getByRole("link", { name: "Remote image reference" })).toHaveAttribute("href", imageUrl);
          expect(imageRequests).toBe(0);
        });
      } finally {
        await context.unroute(imageUrl);
      }
    },
  );
});
