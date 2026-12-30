import { expect, test } from "#/sdk";
import { incident } from "#/fixtures/tickets.ts";

test.describe("Appearance", { tag: "@feature/ticket-types" }, () => {
  test(
    "stores a new Type appearance and shows it on an existing Ticket without changing either",
    {
      annotation: [
        { type: "requirement", description: "TICKET-TYPE-FR-0005" },
        { type: "requirement", description: "TICKET-TYPE-UI-0001" },
      ],
    },
    async ({ taskmigo }) => {
      const { page, api, data, web } = taskmigo;

      const { type, ticket } = await test.step("Given an existing Ticket with a configured Type", async () => {
        await taskmigo.signIn();
        const { type, tickets } = await data.load(incident);
        await api.patch(`ticket-types/${type.id}`, { color: "oklch(0.637 0.237 25.331)", icon: "BUG" });

        return { type, ticket: tickets.elevator };
      });

      const picker = page.getByRole("button", { name: "Color", exact: true });
      const icon = page.getByLabel("Icon", { exact: true });

      const color = await test.step("When the manager saves another color and icon", async () => {
        await web.ticketType.open(type.id);
        await picker.click();
        const popup = page.getByRole("dialog", { name: "Choose color" });
        await popup.getByLabel("HEX", { exact: true }).fill("#a1b2c3");
        await expect(picker).toHaveText("#A1B2C3");
        const color = await picker.getAttribute("data-color-value");
        await page.keyboard.press("Escape");
        await expect(popup).toBeHidden();
        await icon.click();
        await page.getByRole("option", { name: "Flag", exact: true }).click();
        await page.getByRole("button", { name: "Save appearance" }).click();
        await expect(page.getByRole("status").filter({ hasText: "Appearance saved." })).toBeVisible();

        return color!;
      });

      await test.step("Then the appearance survives a reload and nothing else of the Type changes", async () => {
        await page.reload();
        await expect(picker).toHaveText("#A1B2C3");
        await expect(picker).toHaveAttribute("data-color-value", color);
        await expect(icon.locator('[data-slot="select-value"]')).toHaveText("Flag");
        expect(await api.get(`ticket-types/${type.id}`)).toEqual({
          ...type,
          color,
          icon: "FLAG",
          updatedAt: expect.any(String),
        });
      });

      await test.step("And the Ticket list shows it on the unchanged Ticket", async () => {
        expect(await api.get(`tickets/${ticket.id}`)).toMatchObject({ ticket, template: type.currentTemplate });
        await web.tickets.open();
        await web.tickets.search(ticket.title);
        await expect(page.getByRole("link", { name: ticket.title, exact: true })).toBeVisible();
        const badge = page.locator("[data-ticket-type-badge]").filter({ hasText: type.name, visible: true }).first();
        await expect(badge).toHaveAttribute("data-ticket-type-icon", "FLAG");
        await expect
          .poll(() =>
            badge.evaluate((element) => (element as HTMLElement).style.getPropertyValue("--x-appearance-color")),
          )
          .toBe(color);
      });
    },
  );
});
