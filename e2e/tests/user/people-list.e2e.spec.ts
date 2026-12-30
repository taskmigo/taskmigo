import { expect, test } from "#/sdk";
import { colleagues } from "#/fixtures/people.ts";

test.describe("People list search", { tag: ["@feature/people", "@feature/search"] }, () => {
  test(
    "filters, sorts and remembers columns for the viewer",
    {
      annotation: [
        { type: "requirement", description: "USER-UI-0001" },
        { type: "requirement", description: "QUERY-FR-0001" },
        { type: "requirement", description: "QUERY-SORT-FR-0001" },
        { type: "testcase", description: "PEOPLE-TC-0051:rLpJyEHM" },
      ],
    },
    async ({ taskmigo }) => {
      const { page, data, web } = taskmigo;

      const { colleague_ben: ben, colleague_clara: clara } =
        await test.step("Given two Users sharing a unique username prefix", async () => {
          await taskmigo.signIn();
          const { users } = await data.load(colleagues);
          await web.people.open();

          return users;
        });

      await test.step("When filtering by the unique username", async () => {
        await web.people.search(ben.username);
      });

      await test.step("Then exactly that row is shown", async () => {
        await expect(page.getByRole("cell", { name: ben.username })).toBeVisible();
        await expect(page.getByRole("cell", { name: clara.username })).toHaveCount(0);
      });

      await test.step("And sorting by username descending reverses the shared-prefix result", async () => {
        await web.people.search("colleague_");
        await page.getByRole("button", { name: "Sort", exact: true }).click();
        await page.getByRole("button", { name: "Add sort" }).click();
        await page.getByRole("combobox", { name: "Sort field 1" }).click();
        await page.getByRole("option", { name: "Username", exact: true }).click();
        await page.getByRole("button", { name: "Sort direction 1: Ascending" }).click();
        await page.getByRole("button", { name: "Apply sorting" }).click();
        const usernames = page.getByRole("cell", { name: new RegExp(`^colleague_.*_${data.workerCode}$`) });
        await expect(usernames).toHaveText([clara.username, ben.username]);
      });

      await test.step("And enabling Email persists after a reload", async () => {
        await page.getByRole("button", { name: "Columns", exact: true }).click();
        await page.getByRole("checkbox", { name: "Email" }).check();
        await page.reload();
        await expect(page.getByRole("columnheader", { name: "Email" })).toBeVisible();
      });
    },
  );
});
