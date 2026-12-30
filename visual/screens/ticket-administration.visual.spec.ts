import type { Page } from "@playwright/test";

import { expectControl, expectFitsViewport, expectListControls } from "#/capture/layout.ts";
import { captureThemes, scrollToBottom, scrollToTop, useLightTheme } from "#/capture/screenshot.ts";
import { signIn } from "#/capture/sign-in.ts";
import { expect, selectScenario, test } from "#/capture/test.ts";

import { bugColor, expectAppearance, typeBadge } from "./ticket-type-badge.ts";

async function expectAdministrationListLayout(page: Page) {
  await expectListControls(page);
  const compact = await page.evaluate(() => matchMedia("(width < 48rem)").matches);
  await expect(page.getByRole("columnheader", { name: "Key", exact: true })).toHaveCount(compact ? 0 : 1);
  expect(await page.getByRole("table").evaluate((table) => table.scrollWidth <= table.parentElement!.clientWidth)).toBe(
    true,
  );
  if (!compact) {
    const widths = await page
      .getByRole("columnheader")
      .evaluateAll((headers) => headers.map((header) => header.getBoundingClientRect().width));
    const total = widths.reduce((sum, width) => sum + width, 0);
    // Leave room for each metadata column even with short values on a wide screen.
    for (const width of widths.slice(1)) {
      expect(width / total).toBeGreaterThanOrEqual(0.14);
    }
  }
}

test(
  "Ticket Type management previews appearance",
  { tag: ["@feature/ticket-fields", "@feature/ticket-types"] },
  async ({ page }, testInfo) => {
    await signIn(page, "/org/default/ticket-types");
    await expectAppearance(typeBadge(page, "Bug"), "Bug", bugColor, "BUG");
    await captureThemes(page, testInfo, "ticket-types");
    await expectAdministrationListLayout(page);
    await useLightTheme(page);
    await page.getByRole("link", { name: "Bug", exact: true }).filter({ visible: true }).click();
    await expect(page.getByRole("heading", { name: "Appearance", exact: true })).toBeVisible();
    const picker = page.getByRole("button", { name: "Color", exact: true });
    const popup = page.getByRole("dialog", { name: "Choose color" });
    const icon = page.getByLabel("Icon", { exact: true });
    await Promise.all([
      expect(picker).toHaveAttribute("data-color-value", bugColor),
      expect(icon.locator('[data-slot="select-value"]')).toHaveText("Bug"),
    ]);
    await expectAppearance(typeBadge(page, "Bug"), "Bug", bugColor, "BUG");
    await captureThemes(page, testInfo, "ticket-type-appearance");
    await useLightTheme(page);
    await picker.focus();
    await page.keyboard.press("Enter");
    await expect(popup).toBeVisible();
    // The picker's behavior is tested with the component. Wait here only for what the image shows.
    await Promise.all([
      expect(popup.getByLabel("HEX", { exact: true })).toHaveValue("#FB2C36"),
      expect(popup.locator("[data-color-area]")).toBeVisible(),
      ...["light", "dark"].map((theme) =>
        expectAppearance(
          popup.locator(`[data-color-preview="${theme}"] [data-ticket-type-badge]`),
          "Bug",
          bugColor,
          "BUG",
        ),
      ),
    ]);
    await captureThemes(page, testInfo, "ticket-type-color-picker");
  },
);

test(
  "Ticket Type creation and retirement confirmation",
  { tag: ["@feature/ticket-fields", "@feature/ticket-types"] },
  async ({ page }, testInfo) => {
    await selectScenario(page, "ticket-type-management");
    await signIn(page, "/org/default/ticket-types");
    const create = page.getByRole("button", { name: "Create ticket type" });
    await create.click();
    // The picture shows the form after the server refused a key that is taken.
    await page.getByLabel("Key", { exact: true }).fill("bug");
    await page.getByLabel("Name", { exact: true }).fill("Incident");
    await create.click();
    await expect(page.getByText("Unable to create ticket type")).toBeVisible();
    await page.getByLabel("Key", { exact: true }).fill("incident");
    await page.getByRole("button", { name: "Add field" }).click();
    await page.getByRole("checkbox", { name: /Description/ }).click();
    await page.getByRole("checkbox", { name: /Priority/ }).click();
    await page.getByRole("button", { name: "Add 2 fields" }).click();
    await expect(page.getByRole("button", { name: "Edit Priority" })).toBeVisible();
    // Adding a field may scroll the page; capture from the top for a stable frame.
    await scrollToTop(page);
    await captureThemes(page, testInfo, "ticket-type-create");
    await useLightTheme(page);
    await create.click();
    await expect(page).toHaveURL(/\/org\/default\/ticket-types\/[^/]+$/);
    const name = page.getByLabel("Name", { exact: true });
    const save = page.getByRole("button", { name: "Save changes", exact: true });
    await expect(name).toHaveValue("Incident");
    await name.fill("Incident response");
    await save.click();
    await expect(page.getByText("Ticket type saved.")).toBeVisible();
    await expectAppearance(typeBadge(page, "Incident response"), "Incident response", "oklch(0.55 0 0)", "TICKET");
    await page.getByLabel("Status", { exact: true }).click();
    await page.getByRole("option", { name: "Retired", exact: true }).click();

    if (testInfo.project.name === "mobile-light") {
      // Clicking the option scrolls the page or not, depending on how far the list has opened; capture at one position.
      await page.evaluate(() => window.scrollTo(0, 65));
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(65);
    }

    await save.click();
    await expect(page.getByRole("button", { name: "Confirm retirement" })).toBeVisible();
    await captureThemes(page, testInfo, "ticket-type-retire-confirmation");
  },
);

test(
  "Ticket Field registration, translation and archiving",
  { tag: ["@feature/ticket-fields", "@feature/ticket-types"] },
  async ({ page }, testInfo) => {
    await selectScenario(page, "ticket-field-management");
    await signIn(page, "/org/default/ticket-fields");
    await expect(page.getByRole("link", { name: "Legacy reference" }).filter({ visible: true })).toBeVisible();
    await captureThemes(page, testInfo, "ticket-fields");
    await expectAdministrationListLayout(page);
    await useLightTheme(page);
    const create = page.getByRole("button", { name: "Create ticket field", exact: true });
    await create.click();
    const label = page.getByLabel(/^Field label/);
    await label.fill("Estimated hours");
    await page.getByLabel("Data type", { exact: true }).click();
    await page.getByRole("option", { name: "NUMBER", exact: true }).click();
    await page.getByLabel("Key", { exact: true }).fill("estimatedHours");
    // The picture shows the button under the pointer.
    await create.hover();
    await captureThemes(page, testInfo, "ticket-field-create");
    await useLightTheme(page);
    await create.click();
    await expect(page).toHaveURL(/\/org\/default\/ticket-fields\/[^/]+$/);
    const save = page.getByRole("button", { name: "Save changes" });
    await expect(page.getByRole("heading", { name: "Estimated hours", level: 1 })).toBeVisible();

    await page.getByRole("button", { name: "Manage translations" }).click();
    const editor = page.getByRole("dialog", { name: "Translations" });
    await editor.getByLabel("Estimated hours").fill("Số giờ ước tính");
    await expect(editor.getByText("1/1 translated").filter({ visible: true }).first()).toBeVisible();
    await captureThemes(page, testInfo, "ticket-field-translations");
    await useLightTheme(page);
    await editor.getByRole("button", { name: "Done" }).click();
    await expect(page.getByText("1 of 2 languages started")).toBeVisible();
    await save.click();
    await expect(page.getByText("Ticket field saved.")).toBeVisible();
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await scrollToTop(page);
    await captureThemes(page, testInfo, "ticket-field-detail");
    await useLightTheme(page);
    await label.fill("Effort");
    await save.click();
    await expect(page.getByRole("heading", { name: "Effort", level: 1 })).toBeVisible();
    await page.getByRole("button", { name: "Archive ticket field" }).click();
    await captureThemes(page, testInfo, "ticket-field-archive-confirmation");
    await useLightTheme(page);
    await page.getByRole("alertdialog").getByRole("button", { name: "Archive field" }).click();
    await expect(page.getByText("Archived", { exact: true })).toBeVisible();
    await scrollToTop(page);
    await captureThemes(page, testInfo, "ticket-field-archived");
  },
);

test(
  "Ticket Template versions, builder, translations and confirmation",
  { tag: ["@feature/ticket-fields", "@feature/ticket-types"] },
  async ({ page }, testInfo) => {
    await selectScenario(page, "ticket-type-management");
    await signIn(page, "/org/default/ticket-types/00000000-0000-4000-8000-000000000100");
    await page.getByRole("tab", { name: "Templates" }).click();
    await page.getByRole("button", { name: "View version 2" }).click();
    await expect(page.getByRole("heading", { name: "Components", exact: true })).toBeVisible();
    await captureThemes(page, testInfo, "ticket-template-detail");
    await useLightTheme(page);
    await page.getByRole("button", { name: "Create new version" }).click();
    const compact = await page.evaluate(() => !matchMedia("(min-width: 1024px)").matches);

    await page.getByRole("button", { name: "Add field" }).click();
    const picker = page.getByRole("dialog", { name: "Add fields" });
    await picker.getByRole("checkbox", { name: /Verified/ }).click();
    await picker.getByLabel("Search by name or key").focus();
    await captureThemes(page, testInfo, "ticket-template-add-fields");
    await useLightTheme(page);
    await picker.getByRole("button", { name: "Add 1 field" }).click();
    await expect(picker).toBeHidden();
    await expect(page.getByRole("button", { name: "Edit Verified" })).toBeVisible();
    // The page stays visible behind the next sheets, so its position must not depend on when a click scrolls it.
    await scrollToBottom(page);

    await page.getByRole("button", { name: "Edit Priority" }).click();
    await page.getByRole("button", { name: "Add option" }).click();
    await page.getByLabel("Key of option 4", { exact: true }).fill("critical");
    await page.getByRole("button", { name: "Reuse option" }).click();
    await expect(page.getByLabel("English label of option 4")).toHaveValue("Critical");

    await page.getByRole("button", { name: "Manage translations" }).click();
    const editor = page.getByRole("dialog", { name: "Translations" });
    await editor.getByLabel("Priority").fill("Mức độ ưu tiên");
    await expect(editor.getByText("5/5 translated").filter({ visible: true }).first()).toBeVisible();
    if (compact) {
      const language = editor.getByRole("button", { name: /^Select language/ });
      if (await language.isVisible()) {
        await language.click();
        await captureThemes(page, testInfo, "ticket-template-languages");
        await useLightTheme(page);
        await page.getByRole("button", { name: /^日本語/ }).click();
      } else {
        await editor.getByRole("button", { name: /^日本語/ }).click();
      }
    } else {
      await editor.getByRole("button", { name: /^日本語/ }).click();
    }
    await expect(editor.getByText("Using English fallback")).toBeVisible();
    await captureThemes(page, testInfo, "ticket-template-translations");
    await useLightTheme(page);
    await editor.getByRole("button", { name: "Done" }).click();
    await expectControl(page.getByLabel(/^Field label/));
    if (compact) {
      await captureThemes(page, testInfo, "ticket-template-field-properties");
      await useLightTheme(page);
      await page.getByRole("button", { name: "Done", exact: true }).click();
    }
    await page.getByRole("button", { name: "Edit Effort" }).click();
    await page.getByLabel("Minimum", { exact: true }).fill("1");
    if (compact) {
      await page.getByRole("button", { name: "Done", exact: true }).click();
    } else {
      await page.getByRole("button", { name: "Edit Priority" }).click();
    }
    await expect(page.getByText("1 added · 2 modified · 0 removed")).toBeVisible();
    await expectFitsViewport(page);
    await scrollToTop(page);
    await captureThemes(page, testInfo, "ticket-template-builder");
    await useLightTheme(page);
    // The keyboard leaves the pointer where it covers nothing of the dialog.
    await page.getByRole("button", { name: "Review changes" }).press("Enter");
    const confirmation = page.getByRole("dialog", { name: "Review changes" });
    await expect(confirmation.getByRole("button", { name: "Activate version 3" })).toBeVisible();
    await captureThemes(page, testInfo, "ticket-template-confirmation");
  },
);

test(
  "Date-time limits of a Ticket Template",
  { tag: ["@feature/ticket-fields", "@feature/ticket-types"] },
  async ({ page }, testInfo) => {
    await selectScenario(page, "ticket-date-time-limits");
    await signIn(page, "/org/default/ticket-types/00000000-0000-4000-8000-000000000100");
    await page.getByRole("tab", { name: "Templates" }).click();
    await page.getByRole("button", { name: "Create new version" }).click();
    await page.getByRole("button", { name: "Edit Cutover" }).click();
    await expect(page.getByLabel("Minimum, date")).toHaveValue("2026-10-25");
    await expect(page.getByLabel("Maximum, time")).toHaveValue("23:59:59");
    await captureThemes(page, testInfo, "ticket-template-date-time-limits");
  },
);
