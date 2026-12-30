import { expect, test } from "#/sdk";
import { ana } from "#/fixtures/people.ts";

test.describe("Edit person", { tag: "@feature/people" }, () => {
  test(
    "confirms the changes, saves them and returns to the details page",
    {
      annotation: [
        { type: "requirement", description: "USER-UI-0005" },
        { type: "requirement", description: "USER-FR-0008" },
        { type: "requirement", description: "USER-AC-0011" },
        { type: "testcase", description: "PEOPLE-TC-0019:Zr1meCpu" },
      ],
    },
    async ({ taskmigo }) => {
      const { page, data } = taskmigo;

      await test.step("Given a person and their edit page", async () => {
        await taskmigo.signIn();
        const { id, username } = (await data.load(ana)).users.ana;
        await page.goto("/instance/users/" + id);
        await page.getByRole("link", { name: "Edit", exact: true }).click();
        await expect(page).toHaveURL(new RegExp("/instance/users/" + id + "/edit$"));
        await expect(page.getByLabel("Username")).toHaveValue(username);
        await expect(page.getByLabel("Username")).not.toBeEditable();
      });

      await test.step("When changing the last name and saving", async () => {
        await page.getByLabel("Last name").fill("Renamed");
        await page.getByRole("button", { name: "Save changes" }).click();
      });

      await test.step("Then the confirmation lists the change, and keeping editing saves nothing", async () => {
        const dialog = page.getByRole("dialog");
        await expect(dialog.getByText("Confirm changes")).toBeVisible();
        await expect(dialog.getByText("Silva", { exact: true })).toBeVisible();
        await expect(dialog.getByText("Renamed", { exact: true })).toBeVisible();
        await dialog.getByRole("button", { name: "Keep editing" }).click();
        await expect(page.getByLabel("Last name")).toHaveValue("Renamed");
        await page.getByRole("button", { name: "Save changes" }).click();
      });

      await test.step("And confirming saves and shows the details page with the new name", async () => {
        await page.getByRole("dialog").getByRole("button", { name: "Confirm and save" }).click();
        await expect(page).toHaveURL(/\/instance\/users\/[0-9a-f-]{36}$/);
        await expect(page.getByRole("heading", { level: 1, name: "Ana Renamed" })).toBeVisible();
        await expect(page.getByRole("link", { name: "Edit", exact: true })).toBeVisible();
      });
    },
  );
});
