import { expect, test } from "#/sdk";

test.describe("Edit person", () => {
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
      test.setTimeout(90_000);
      const { page, api } = taskmigo;
      const key = "edit_" + crypto.randomUUID().replaceAll("-", "");
      const usersUrl = new URL("v0/users", api.browserApiBaseUrl).href;
      const headers = { Origin: new URL(api.browserApiBaseUrl).origin, "Content-Type": "application/json" };

      await test.step("Given a person and their edit page", async () => {
        await taskmigo.signIn();
        const created = await api.request.post(usersUrl, {
          headers,
          data: { username: key, firstName: "Edit", lastName: "Person", emails: [key + "@example.com"] },
        });
        expect(created.status()).toBe(201);
        const { id } = (await created.json()).data;
        await page.goto("/team/people/" + id);
        await page.getByRole("link", { name: "Edit", exact: true }).click();
        await expect(page).toHaveURL(new RegExp("/team/people/" + id + "/edit$"));
        await expect(page.getByLabel("Username")).toHaveValue(key);
        await expect(page.getByLabel("Username")).not.toBeEditable();
      });

      await test.step("When changing the last name and saving", async () => {
        await page.getByLabel("Last name").fill("Renamed");
        await page.getByRole("button", { name: "Save changes" }).click();
      });

      await test.step("Then the confirmation lists the change, and keeping editing saves nothing", async () => {
        const dialog = page.getByRole("dialog");
        await expect(dialog.getByText("Confirm changes")).toBeVisible();
        await expect(dialog.getByText("Person", { exact: true })).toBeVisible();
        await expect(dialog.getByText("Renamed", { exact: true })).toBeVisible();
        await dialog.getByRole("button", { name: "Keep editing" }).click();
        await expect(page.getByLabel("Last name")).toHaveValue("Renamed");
        await page.getByRole("button", { name: "Save changes" }).click();
      });

      await test.step("And confirming saves and shows the details page with the new name", async () => {
        await page.getByRole("dialog").getByRole("button", { name: "Confirm and save" }).click();
        await expect(page).toHaveURL(/\/team\/people\/[0-9a-f-]{36}$/);
        await expect(page.getByRole("heading", { level: 1, name: "Edit Renamed" })).toBeVisible();
        await expect(page.getByRole("link", { name: "Edit", exact: true })).toBeVisible();
      });
    },
  );
});
