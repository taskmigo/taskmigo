import { expect, test } from "#/sdk";

test.describe("Add person", () => {
  test(
    "registers a person and rejects a duplicate username while keeping the entered data",
    {
      annotation: [
        { type: "requirement", description: "USER-UI-0001" },
        { type: "requirement", description: "USER-FR-0004" },
        { type: "testcase", description: "PEOPLE-TC-0005:1i66FKwt" },
      ],
    },
    async ({ taskmigo }) => {
      test.setTimeout(90_000);
      const { page } = taskmigo;
      const username = "added_" + crypto.randomUUID().replaceAll("-", "");

      await test.step("Given the Add person form", async () => {
        await taskmigo.signIn();
        await page.goto("/team/people/new");
        await expect(page.getByText("does not create sign-in credentials")).toBeVisible();
      });

      await test.step("When registering a new person", async () => {
        await page.getByLabel("First name").fill("Added");
        await page.getByLabel("Last name").fill("Person");
        await page.getByLabel("Username").fill(username);
        await page.getByRole("button", { name: "Add person" }).click();
      });

      await test.step("Then the list shows the person", async () => {
        await expect(page).toHaveURL(/\/team\/people$/);
        await page.getByRole("button", { name: "Filter", exact: true }).click();
        await page.getByLabel("Username").fill(username);
        await page.getByRole("button", { name: "Apply filters" }).click();
        await expect(page.getByRole("cell", { name: username })).toBeVisible();
      });

      await test.step("And registering the same username again keeps every field", async () => {
        await page.goto("/team/people/new");
        await page.getByLabel("First name").fill("Again");
        await page.getByLabel("Last name").fill("Person");
        await page.getByLabel("Username").fill(username);
        await page.getByRole("button", { name: "Add person" }).click();
        await expect(page.getByText("Unable to add person")).toBeVisible();
        await expect(page.getByLabel("First name")).toHaveValue("Again");
        await expect(page.getByLabel("Username")).toHaveValue(username);
      });
    },
  );
});
