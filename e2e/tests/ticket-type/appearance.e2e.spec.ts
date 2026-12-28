import { expect, test } from "#/sdk";

test.describe("Appearance", () => {
  test(
    "validates and persists Type appearance without replacing its Template or Ticket",
    {
      annotation: [
        { type: "requirement", description: "TICKET-TYPE-FR-0005" },
        { type: "requirement", description: "TICKET-TYPE-UI-0001" },
        { type: "testcase", description: "TICKET-SCREENS-TC-0111:ti5iC_ZC" },
      ],
    },
    async ({ taskmigo }) => {
      test.setTimeout(90_000);
      const { page, api } = taskmigo;
      const key = "appearance_" + crypto.randomUUID().replaceAll("-", "");
      const name = "Appearance " + key;
      const title = name + " ticket";
      const typesUrl = new URL("v0/ticket-types", api.browserApiBaseUrl).href;
      const ticketsUrl = new URL("v0/tickets", api.browserApiBaseUrl).href;
      const headers = { Origin: new URL(api.browserApiBaseUrl).origin, "Content-Type": "application/json" };
      const bugColor = "oklch(0.637 0.237 25.331)";

      const { type, ticket } = await test.step("Given an existing Ticket with a configured Type", async () => {
        await taskmigo.signIn();
        const created = await api.request.post(typesUrl, { headers, data: { key, name, fields: [] } });
        expect(created.status()).toBe(201);
        const { data: type } = await created.json();
        const configured = await api.request.patch(typesUrl + "/" + type.id, {
          headers,
          data: { color: bugColor, icon: "BUG" },
        });
        expect(configured.status()).toBe(200);
        const createdTicket = await api.request.post(ticketsUrl, {
          headers,
          data: {
            ticketTypeId: type.id,
            expectedTemplateVersionId: type.currentTemplate.id,
            title,
            status: "Open",
            customFields: {},
          },
        });
        expect(createdTicket.status()).toBe(201);
        await page.goto("/work/ticket-types/" + type.id);
        await expect(page.getByRole("heading", { name: "Appearance", exact: true })).toBeVisible();
        return { type, ticket: (await createdTicket.json()).data };
      });

      const picker = page.getByRole("button", { name: "Color", exact: true });
      const popup = page.getByRole("dialog", { name: "Choose color" });
      const hex = popup.getByLabel("HEX", { exact: true });
      const icon = page.getByLabel("Icon", { exact: true });
      const save = page.getByRole("button", { name: "Save appearance" });
      const badge = page.locator("[data-ticket-type-badge]").filter({ hasText: name, visible: true }).first();

      const expectBadge = async (color: string, glyph: string) => {
        await expect(badge).toBeVisible();
        await expect(badge).toHaveText(name);
        await expect(badge).toHaveAttribute("data-ticket-type-icon", glyph);
        await expect(badge.locator("svg")).toBeVisible();
        await expect
          .poll(() =>
            badge.evaluate((element) => (element as HTMLElement).style.getPropertyValue("--x-appearance-color")),
          )
          .toBe(color);
      };

      await test.step("When the manager resets the appearance and enters an invalid color", async () => {
        await page.getByRole("button", { name: "Reset appearance" }).click();
        await expect(picker).toHaveAttribute("data-color-value", "oklch(0.55 0 0)");
        await expectBadge("oklch(0.55 0 0)", "TICKET");
        await picker.click();
        await hex.fill("#123");
      });

      await test.step("Then invalid input cannot be saved", async () => {
        await expect(hex).toHaveAttribute("aria-invalid", "true");
        await expect(save).toBeDisabled();
        const persisted = await api.request.get(typesUrl + "/" + type.id);
        expect(persisted.status()).toBe(200);
        expect((await persisted.json()).data).toMatchObject({ color: bugColor, icon: "BUG" });
      });

      await test.step("When the manager enters and saves a valid HEX color", async () => {
        await hex.fill("#a1b2c3");
        await expect(hex).toHaveValue("#A1B2C3");
        await expect(picker).toHaveText("#A1B2C3");
        await expect(picker).toHaveAttribute("data-color-value", /^oklch\(/);
        await page.keyboard.press("Escape");
        await save.click();
      });

      await test.step("Then the saved HEX color survives reload", async () => {
        await expect(page.getByRole("status").filter({ hasText: "Appearance saved." })).toBeVisible();
        const savedColor = await picker.getAttribute("data-color-value");
        await page.reload();
        await expect(picker).toHaveAttribute("data-color-value", savedColor ?? "");
        await picker.click();
        await expect(hex).toHaveValue("#A1B2C3");
        await expect(picker).toHaveText("#A1B2C3");
        await expect(picker).toHaveAttribute("data-color-value", savedColor ?? "");
        await page.keyboard.press("Escape");
      });

      const wideGamut = "oklch(0.7 0.4 30)";
      await test.step("When a wide-gamut color is saved through the application API", async () => {
        const seeded = await api.request.patch(typesUrl + "/" + type.id, { headers, data: { color: wideGamut } });
        expect(seeded.status()).toBe(200);
        await page.reload();
        await expect(picker).toHaveAttribute("data-color-value", wideGamut);
        await picker.click();
      });

      await test.step("Then the chooser preserves the wide-gamut color without inventing HEX", async () => {
        await expect(hex).toHaveValue("");
        await expect(picker).toHaveText("No HEX equivalent");
        await expect(popup.getByText("This color has no exact HEX equivalent.")).toBeVisible();
        await expect(picker).toHaveAttribute("data-color-value", wideGamut);
      });

      const updatedColor = await test.step("When the manager chooses a replacement color and icon", async () => {
        const green = popup.getByRole("button", { name: "Green", exact: true });
        await green.click();
        await expect(hex).toHaveValue("#009A60");
        await expect(picker).toHaveText("#009A60");
        await expect(green).toHaveAttribute("aria-pressed", "true");
        await expect(picker).toHaveAttribute("data-color-value", /^oklch\(/);
        const color = (await picker.getAttribute("data-color-value")) ?? "";
        await page.keyboard.press("Escape");
        await expect(popup).toBeHidden();
        await icon.click();
        await page.getByRole("option", { name: "Flag", exact: true }).click();
        await expectBadge(color, "FLAG");
        await save.click();
        return color;
      });

      await test.step("Then the saved appearance is shown on the existing Ticket without changing its data", async () => {
        await expect(page.getByRole("status").filter({ hasText: "Appearance saved." })).toBeVisible();
        await page.reload();
        await expect(picker).toHaveAttribute("data-color-value", updatedColor);
        await expect(icon.locator('[data-slot="select-value"]')).toHaveText("Flag");
        const persisted = await api.request.get(typesUrl + "/" + type.id);
        expect(persisted.status()).toBe(200);
        expect((await persisted.json()).data).toMatchObject({
          id: type.id,
          key,
          name,
          status: "ACTIVE",
          color: updatedColor,
          icon: "FLAG",
          currentTemplate: type.currentTemplate,
        });
        const detail = await api.request.get(ticketsUrl + "/" + ticket.id);
        expect(detail.status()).toBe(200);
        expect((await detail.json()).data).toMatchObject({ ticket, template: type.currentTemplate });
        await page.goto("/work/tickets");
        await page.getByRole("button", { name: "Filter", exact: true }).click();
        await page.getByLabel("Search by title").fill(title);
        await page.getByRole("button", { name: "Apply filters" }).click();
        await expect(page.getByRole("link", { name: title, exact: true })).toBeVisible();
        await expectBadge(updatedColor, "FLAG");
      });
    },
  );
});
