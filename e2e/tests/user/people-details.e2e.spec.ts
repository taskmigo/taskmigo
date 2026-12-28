import { expect, test } from "#/sdk";

test.describe("People details", () => {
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
      test.setTimeout(90_000);
      const { page, api } = taskmigo;
      const key = "detail_" + crypto.randomUUID().replaceAll("-", "");
      const usersUrl = new URL("v0/users", api.browserApiBaseUrl).href;
      const headers = { Origin: new URL(api.browserApiBaseUrl).origin, "Content-Type": "application/json" };

      await test.step("Given a listed person", async () => {
        await taskmigo.signIn();
        const created = await api.request.post(usersUrl, {
          headers,
          data: { username: key, firstName: "Detail", lastName: "Person", emails: [key + "@example.com"] },
        });
        expect(created.status()).toBe(201);
        await page.goto("/team/people");
        await page.getByRole("button", { name: "Filter", exact: true }).click();
        await page.getByLabel("Username").fill(key);
        await page.getByRole("button", { name: "Apply filters" }).click();
        await expect(page.getByRole("cell", { name: key })).toBeVisible();
      });

      await test.step("When toggling the row checkbox", async () => {
        await page
          .getByRole("row", { name: new RegExp(key) })
          .getByRole("checkbox")
          .check();
        await expect(page).toHaveURL(/\/team\/people$/);
      });

      await test.step("And opening the person by name", async () => {
        await page.getByRole("link", { name: "Detail Person" }).click();
      });

      await test.step("Then the details page shows the person under the People breadcrumb", async () => {
        await expect(page).toHaveURL(/\/team\/people\/[0-9a-f-]{36}$/);
        await expect(page.getByRole("heading", { level: 1, name: "Detail Person" })).toBeVisible();
        await expect(
          page.getByRole("navigation", { name: "breadcrumb" }).getByRole("link", { name: "People" }),
        ).toBeVisible();
        await expect(page.getByText(key + "@example.com")).toBeVisible();
      });

      await test.step("And an unknown person gives a non-disclosing unavailable state", async () => {
        await page.goto("/team/people/" + crypto.randomUUID());
        await expect(page.getByText("This person is not available")).toBeVisible();
      });
    },
  );
});
