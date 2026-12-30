import { expect, test, unknownId } from "#/sdk";
import { ana } from "#/fixtures/people.ts";

test.describe("People details", { tag: "@feature/people" }, () => {
  test(
    "opens a person from the list name, keeps the checkbox independent and hides unknown people",
    {
      annotation: [
        { type: "requirement", description: "USER-UI-0003" },
        { type: "requirement", description: "USER-AC-0008" },
        { type: "testcase", description: "PEOPLE-TC-0058:tvzRlr0R" },
      ],
    },
    async ({ taskmigo }) => {
      const { page, data, web } = taskmigo;

      const person = await test.step("Given a listed person", async () => {
        await taskmigo.signIn();
        const { users } = await data.load(ana);
        await web.people.open();
        await web.people.search(users.ana.username);
        await expect(page.getByRole("cell", { name: users.ana.username })).toBeVisible();

        return users.ana;
      });
      const row = page.getByRole("row", { name: new RegExp(person.username) });

      await test.step("When toggling the row checkbox", async () => {
        await row.getByRole("checkbox").check();
        await expect(page).toHaveURL(/\/instance\/users$/);
      });

      await test.step("And opening the person by name", async () => {
        await row.getByRole("link", { name: "Ana Silva" }).click();
      });

      await test.step("Then the details page shows the person under the People breadcrumb", async () => {
        await expect(page).toHaveURL(/\/instance\/users\/[0-9a-f-]{36}$/);
        await expect(page.getByRole("heading", { level: 1, name: "Ana Silva" })).toBeVisible();
        await expect(
          page.getByRole("navigation", { name: "breadcrumb" }).getByRole("link", { name: "Users" }),
        ).toBeVisible();
        await expect(page.getByText(person.emails[0]!)).toBeVisible();
      });

      await test.step("And an unknown person gives a non-disclosing unavailable state", async () => {
        await page.goto("/instance/users/" + unknownId);
        await expect(page.getByText("This person is not available")).toBeVisible();
      });
    },
  );
});
