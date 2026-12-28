import { expect, test } from "#/sdk";

test.describe("People list search", () => {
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
      test.setTimeout(90_000);
      const { page, api } = taskmigo;
      const key = "people_" + crypto.randomUUID().replaceAll("-", "");
      const usersUrl = new URL("v0/users", api.browserApiBaseUrl).href;
      const headers = { Origin: new URL(api.browserApiBaseUrl).origin, "Content-Type": "application/json" };

      await test.step("Given two Users sharing a unique username prefix", async () => {
        await taskmigo.signIn();
        for (const suffix of ["a", "b"]) {
          const created = await api.request.post(usersUrl, {
            headers,
            data: { username: key + "_" + suffix, firstName: "Listed", lastName: "Person " + suffix },
          });
          expect(created.status()).toBe(201);
        }
        await page.goto("/team/people");
      });

      await test.step("When filtering by the unique username", async () => {
        await page.getByRole("button", { name: "Filter", exact: true }).click();
        await page.getByLabel("Username").fill(key + "_a");
        await page.getByRole("button", { name: "Apply filters" }).click();
      });

      await test.step("Then exactly that row is shown", async () => {
        await expect(page.getByRole("cell", { name: key + "_a" })).toBeVisible();
        await expect(page.getByRole("cell", { name: key + "_b" })).toHaveCount(0);
      });

      await test.step("And sorting by username descending reverses the shared-prefix result", async () => {
        await page.getByRole("button", { name: /^Filter/ }).click();
        await page.getByLabel("Username").fill(key);
        await page.getByRole("button", { name: "Apply filters" }).click();
        await page.getByRole("button", { name: "Sort", exact: true }).click();
        await page.getByRole("button", { name: "Add sort" }).click();
        await page.getByRole("combobox", { name: "Sort field 1" }).click();
        await page.getByRole("option", { name: "Username", exact: true }).click();
        await page.getByRole("button", { name: "Sort direction 1: Ascending" }).click();
        await page.getByRole("button", { name: "Apply sorting" }).click();
        const usernames = page.getByRole("cell", { name: new RegExp("^" + key) });
        await expect(usernames).toHaveText([key + "_b", key + "_a"]);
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
