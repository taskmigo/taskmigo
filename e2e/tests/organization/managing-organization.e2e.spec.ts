import { accepted, expect, test, type Created } from "#/sdk";
import { managedPeople } from "#/fixtures/people.ts";

test.describe("Managing Organization of an account", { tag: ["@feature/organizations", "@feature/people"] }, () => {
  test(
    "The Organization that is made responsible for a person finds them, and another one after a move",
    {
      annotation: [
        { type: "testcase", description: "MANAGING-ORGANIZATION-TC-0042:rOHjEw9h" },
        { type: "requirement", description: "USER-AC-0023" },
        { type: "requirement", description: "USER-FR-0014" },
      ],
    },
    async ({ taskmigo }) => {
      const { api, data } = taskmigo;
      const unique = data.scenarioCode;
      const password = crypto.randomUUID();
      const firstTab = await taskmigo.openBrowser();
      const secondTab = await taskmigo.openBrowser();

      try {
        const { first, second, person } =
          await test.step("Given two Organizations with a manager each and a person without a record", async () => {
            await taskmigo.signIn();
            const { users } = await data.create(managedPeople);
            const organizations = [];

            for (const [prefix, manager, tab] of [
              ["first", users.first_manager, firstTab],
              ["second", users.second_manager, secondTab],
            ] as const) {
              const secret = { data: { password, changeRequired: false } };
              accepted(await api.send("POST", `users/${manager.id}/password`, secret));
              const name = `${prefix} ${unique}`;
              await api.post<Created>("organizations", {
                key: `${prefix}-${unique}`,
                name,
                administratorIds: [manager.id],
              });
              await tab.web.signIn({ credentials: { username: manager.username, password } });
              organizations.push({ key: `${prefix}-${unique}`, name, page: tab.page });
            }

            return {
              first: { ...organizations[0]!, manager: users.first_manager },
              second: organizations[1]!,
              person: users.member,
            };
          });

        const administrator = taskmigo.page;
        const card = administrator.getByRole("region", { name: "Managed by" });
        const row = new RegExp(person.username);

        async function makeResponsible(name: string) {
          await card.getByRole("button", { name: "Change" }).click();
          const dialog = administrator.getByRole("dialog");
          await dialog.getByRole("combobox", { name: "Managed by" }).click();
          await administrator.getByRole("option", { name }).click();
          await dialog.getByRole("button", { name: "Confirm change" }).click();
          await expect(card).toContainText(name);
        }

        await test.step("When the administrator makes the first Organization responsible for the person", async () => {
          await administrator.goto(`/instance/users/${person.id}`);
          await expect(card).toContainText("Instance administration");
          await makeResponsible(first.name);
        });

        await test.step("Then its manager finds the person among its people and opens them", async () => {
          await first.page.goto(`/org/${first.key}/members`);
          await expect(first.page.getByRole("row", { name: row })).toContainText("Managed account");
          await first.page.getByRole("row", { name: row }).getByRole("link").click();
          await expect(first.page).toHaveURL(new RegExp(`/org/${first.key}/members/${person.id}$`));
          await expect(first.page.getByRole("heading", { level: 1, name: "Milo Adler" })).toBeVisible();
        });

        await test.step("When the administrator moves the responsibility to the second one", async () => {
          await makeResponsible(second.name);
        });

        await test.step("Then only its manager lists the person, also after a reload", async () => {
          await second.page.goto(`/org/${second.key}/members`);
          await expect(second.page.getByRole("row", { name: row })).toContainText("Managed account");
          await second.page.reload();
          await second.page.getByRole("row", { name: row }).getByRole("link").click();
          await expect(second.page).toHaveURL(new RegExp(`/org/${second.key}/members/${person.id}$`));
          await expect(second.page.getByRole("heading", { level: 1, name: "Milo Adler" })).toBeVisible();

          await first.page.goto(`/org/${first.key}/members`);
          await expect(first.page.getByRole("row", { name: new RegExp(first.manager.username) })).toBeVisible();
          await expect(first.page.getByRole("row", { name: row })).toHaveCount(0);
          await administrator.reload();
          await expect(card).toContainText(second.name);
        });
      } finally {
        await firstTab.context.close();
        await secondTab.context.close();
      }
    },
  );
});
