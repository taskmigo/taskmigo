import { expect, test } from "#/sdk";
import { ana } from "#/fixtures/people.ts";

test.describe("Add person", { tag: "@feature/people" }, () => {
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
      const { page, data, web } = taskmigo;
      const { firstName, lastName, username } = data.values(ana).users.ana;

      await test.step("Given the Add person form", async () => {
        await taskmigo.signIn();
        await page.goto("/instance/users/new");
        await expect(page.getByText("does not create sign-in credentials")).toBeVisible();
      });

      await test.step("When registering a new person", async () => {
        await page.getByLabel("First name").fill(firstName);
        await page.getByLabel("Last name").fill(lastName);
        await page.getByLabel("Username").fill(username);
        await page.getByRole("button", { name: "Add user" }).click();
      });

      await test.step("Then the list shows the person", async () => {
        await expect(page).toHaveURL(/\/instance\/users$/);
        await web.people.search(username);
        await expect(page.getByRole("cell", { name: username })).toBeVisible();
      });

      await test.step("And registering the same username again keeps every field", async () => {
        await page.goto("/instance/users/new");
        await page.getByLabel("First name").fill("Again");
        await page.getByLabel("Last name").fill(lastName);
        await page.getByLabel("Username").fill(username);
        await page.getByRole("button", { name: "Add user" }).click();
        await expect(page.getByText("Unable to add person")).toBeVisible();
        await expect(page.getByLabel("First name")).toHaveValue("Again");
        await expect(page.getByLabel("Username")).toHaveValue(username);
      });
    },
  );
});
