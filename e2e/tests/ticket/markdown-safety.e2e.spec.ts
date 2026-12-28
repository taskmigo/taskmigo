import { expect, test, type TicketDetail } from "#/sdk";

test.describe("Markdown safety", () => {
  test(
    "renders untrusted descriptions as inert content without automatic remote image requests",
    { annotation: { type: "requirement", description: "TICKET-UI-0003" } },
    async ({ taskmigo }) => {
      const { api, page, context, seed, web } = taskmigo;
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

      const id = await test.step("Given a persisted Ticket containing untrusted Markdown", async () => {
        await taskmigo.signIn();
        const { id } = await seed.ticket(await seed.taskType(), { title, customFields: { description } });
        const { ticket } = await api.get<TicketDetail>(`tickets/${id}`);
        expect(ticket.customFields).toMatchObject({ description });

        return id;
      });

      let imageRequests = 0;
      await context.route(imageUrl, async (route) => {
        imageRequests++;
        await route.abort();
      });
      try {
        await test.step("When the user opens the read-only Ticket", async () => {
          await web.ticket.open(id);
          await expect(web.ticket.heading(title)).toBeVisible();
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
