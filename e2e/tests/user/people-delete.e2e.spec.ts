import { expect, test, uniqueKey } from "#/sdk";

test.describe("Delete selected people", () => {
  test(
    "deletes several people at once and never lists the signed-in account",
    {
      annotation: [
        { type: "requirement", description: "USER-UI-0001" },
        { type: "requirement", description: "USER-BR-0003" },
        { type: "requirement", description: "USER-UI-0002" },
      ],
    },
    async ({ taskmigo }) => {
      const { page, seed, web } = taskmigo;
      const key = uniqueKey("removable");

      const signedIn = await test.step("Given two removable Users", async () => {
        const username = await taskmigo.signIn();
        for (const suffix of ["a", "b"]) {
          await seed.user({ username: key + "_" + suffix, firstName: "Removable", lastName: key + suffix });
        }
        await web.people.open();
        await web.people.search(key);
        // The new Users are also in the unfiltered list, so only the row count shows that the filter took effect.
        await expect(page.getByRole("row")).toHaveCount(3);
        await expect(page.getByRole("cell", { name: key + "_a" })).toBeVisible();
        return username;
      });

      await test.step("When selecting the page and confirming deletion", async () => {
        const deleteAction = page.getByRole("button", { name: "Delete", exact: true });
        const table = page.getByRole("table");
        await expect(deleteAction).toBeDisabled();
        const before = { delete: await deleteAction.boundingBox(), table: await table.boundingBox() };
        await page.getByLabel("Select all people on this page").check();
        await expect(deleteAction).toBeEnabled();
        expect({ delete: await deleteAction.boundingBox(), table: await table.boundingBox() }).toEqual(before);
        await expect(page.getByText("2 selected")).toBeVisible();
        await page.getByRole("button", { name: "Delete", exact: true }).click();
        await page.getByRole("button", { name: "Delete", exact: true }).last().click();
      });

      await test.step("Then both are retained and can no longer be selected", async () => {
        await expect(page.getByText("2 deleted, 0 failed.")).toBeVisible();
        await page.getByRole("button", { name: "Close" }).click();
        for (const suffix of ["a", "b"]) {
          const row = page.getByRole("row", { name: new RegExp(key + "_" + suffix) });
          await expect(row.getByText("RETAINED")).toBeVisible();
          await expect(row.getByRole("checkbox")).toBeDisabled();
        }
      });

      await test.step("And the signed-in account is never listed", async () => {
        await web.people.search(signedIn);
        await expect(page.getByRole("cell", { name: signedIn, exact: true })).toHaveCount(0);
        await expect(page.getByRole("button", { name: "Clear filters" })).toBeVisible();
      });
    },
  );
});
