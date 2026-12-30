import { accepted, expect, refusal, test, type Created } from "#/sdk";
import { colleagues, organizationPeople } from "#/fixtures/people.ts";

test.describe(
  "Instance administration",
  { tag: ["@feature/access", "@feature/organizations", "@feature/people"] },
  () => {
    test(
      "An address of the Instance or an Organization restores that scope, and each tab saves in its own",
      {
        annotation: [
          { type: "requirement", description: "WORKSPACE-UI-0010" },
          { type: "requirement", description: "WORKSPACE-FR-0001" },
          { type: "testcase", description: "WORKSPACE-TC-0221:L-6993LH" },
          { type: "testcase", description: "WORKSPACE-TC-0226:J8YX-lIy" },
        ],
      },
      async ({ taskmigo }) => {
        test.setTimeout(180_000);
        const { page, api, data } = taskmigo;
        const unique = data.scenarioCode;
        const key = "scopes-" + unique;
        const name = "Scopes " + unique;
        const instanceName = "Instance group " + unique;
        const organizationName = "Organization group " + unique;

        const navigation = (tab: typeof page) => tab.getByRole("navigation", { name: "Workspace navigation" });
        const trail = (tab: typeof page) => tab.getByRole("navigation", { name: "breadcrumb" });

        const groups = await test.step("Given a Group of the Instance and one of an Organization", async () => {
          await taskmigo.signIn();
          const { administrator } = (await data.create(organizationPeople)).users;
          const organization = await api.post<Created>("organizations", {
            key,
            name,
            administratorIds: [administrator.id],
          });
          const params = { organizationId: organization.id };
          const instance = await api.post<Created>("groups", { code: "instance_" + unique, displayName: instanceName });
          const own = await api.post<Created>(
            "groups",
            { code: "organization_" + unique, displayName: organizationName },
            params,
          );

          return { instance: instance.id, organization: own.id, params };
        });

        const ofInstance = "/instance/groups/" + groups.instance;
        const ofOrganization = `/org/${key}/groups/${groups.organization}`;

        const showsInstance = async (tab: typeof page, group: string) => {
          await expect(tab).toHaveURL(ofInstance);
          await expect(tab.getByRole("button", { name: "Instance administration", exact: true })).toBeVisible();
          await expect(navigation(tab).getByRole("link", { name: "Users", exact: true })).toBeVisible();
          await expect(trail(tab)).toContainText("Instance administration");
          await expect(tab.getByRole("heading", { level: 1, name: group })).toBeVisible();
        };

        const showsOrganization = async (tab: typeof page, group: string) => {
          await expect(tab).toHaveURL(ofOrganization);
          await expect(tab.getByRole("button", { name: "Organization: " + name })).toBeVisible();
          await expect(navigation(tab).getByRole("link", { name: "People", exact: true })).toBeVisible();
          await expect(trail(tab)).toContainText(name);
          await expect(tab.getByRole("heading", { level: 1, name: group })).toBeVisible();
        };

        await test.step("When each address is opened, one after the other", async () => {
          await page.goto(ofInstance);
          await showsInstance(page, instanceName);
          await page.reload();
          await showsInstance(page, instanceName);
          await page.goto(ofOrganization);
          await showsOrganization(page, organizationName);
        });

        await test.step("And the scope is switched in the workspace, without loading a page anew", async () => {
          const choose = async (from: string, to: string) => {
            await page.getByRole("button", { name: from, exact: true }).click();
            const switcher = page.getByRole("dialog", { name: "Switch organization" });
            if (to === name) await switcher.getByRole("searchbox").fill(key);
            await switcher.getByRole("link", { name: to }).click();
          };
          const inOrganization = async (address: string) => {
            await expect(page).toHaveURL(address);
            await expect(page.getByRole("button", { name: "Organization: " + name })).toBeVisible();
            await expect(trail(page)).toContainText(name);
            await expect(navigation(page).getByRole("link", { name: "People", exact: true })).toBeVisible();
            await expect(navigation(page).getByRole("link", { name: "Users", exact: true })).toHaveCount(0);
          };
          const inInstance = async (address: string) => {
            await expect(page).toHaveURL(address);
            await expect(page.getByRole("button", { name: "Instance administration", exact: true })).toBeVisible();
            await expect(trail(page)).toContainText("Instance administration");
            await expect(navigation(page).getByRole("link", { name: "Users", exact: true })).toBeVisible();
            await expect(navigation(page).getByRole("link", { name: "People", exact: true })).toHaveCount(0);
          };
          const showsGroupOfInstance = async () => {
            await inInstance(ofInstance);
            await expect(page.getByRole("heading", { level: 1, name: instanceName })).toBeVisible();
          };
          const listsGroupOfOrganization = async () => {
            await inOrganization(`/org/${key}/groups`);
            await expect(
              page.getByRole("main").getByRole("link", { name: organizationName, exact: true }),
            ).toBeVisible();
            await expect(page.getByRole("main").getByRole("link", { name: instanceName, exact: true })).toHaveCount(0);
          };

          await page.goto(ofInstance);
          await showsInstance(page, instanceName);
          await choose("Instance administration", name);
          await inOrganization(`/org/${key}/tickets`);
          await navigation(page).getByRole("link", { name: "Groups", exact: true }).click();
          await listsGroupOfOrganization();
          await page.goBack();
          await inOrganization(`/org/${key}/tickets`);
          await page.goBack();
          await showsGroupOfInstance();
          await page.goForward();
          await inOrganization(`/org/${key}/tickets`);
          await page.goForward();
          await listsGroupOfOrganization();
          await choose("Organization: " + name, "Instance administration");
          await inInstance("/instance/users");
          await page.goBack();
          await listsGroupOfOrganization();
          await page.goForward();
          await inInstance("/instance/users");
          await page.goto(ofInstance);
          await showsInstance(page, instanceName);
          await page.goto(ofOrganization);
          await showsOrganization(page, organizationName);
        });

        await test.step("Then Back, Forward and reload show the scope of the address", async () => {
          await page.goBack();
          await showsInstance(page, instanceName);
          await page.goForward();
          await showsOrganization(page, organizationName);
          await page.reload();
          await showsOrganization(page, organizationName);
        });

        const second = await test.step("When one tab is in the Instance and another in the Organization", async () => {
          await page.goto(ofInstance);
          const second = await taskmigo.openTab();
          await second.page.goto(ofOrganization);
          await showsOrganization(second.page, organizationName);

          return second;
        });

        await test.step("And the Group of each tab is renamed", async () => {
          const rename = async (tab: typeof page, to: string) => {
            await tab.getByRole("link", { name: "Edit", exact: true }).click();
            await tab.getByLabel(/^Name/).fill(to);
            await tab.getByRole("button", { name: "Save changes" }).click();
            await tab.getByRole("dialog").getByRole("button", { name: "Confirm and save" }).click();
            await expect(tab.getByRole("heading", { level: 1, name: to })).toBeVisible();
          };
          await rename(second.page, organizationName + " saved");
          await rename(page, instanceName + " saved");
          await second.page.close();
        });

        await test.step("Then each is stored in its own scope", async () => {
          const nameOf = async (id: string, params?: { organizationId: string }) =>
            (await api.get<{ displayName: string }>("groups/" + id, params)).displayName;
          expect(await nameOf(groups.instance)).toBe(instanceName + " saved");
          expect(await nameOf(groups.organization, groups.params)).toBe(organizationName + " saved");
        });
      },
    );

    test(
      "Somebody who loses access to the Instance finds its pages closed and their changes refused",
      {
        tag: "@smoke",
        annotation: [
          { type: "requirement", description: "AUTHORIZATION-BR-0039" },
          { type: "requirement", description: "AUTHORIZATION-BR-0040" },
          { type: "testcase", description: "WORKSPACE-TC-0228:rsHjw6-c" },
        ],
      },
      async ({ taskmigo }) => {
        test.setTimeout(180_000);
        const { page, api, data } = taskmigo;
        const unique = data.scenarioCode;
        const password = crypto.randomUUID();
        const personTab = await taskmigo.openBrowser();

        try {
          const person = await test.step("Given a person who administers the Instance", async () => {
            await taskmigo.signIn();
            const { colleague_ben: ben } = (await data.create(colleagues)).users;
            await page.goto("/instance/users/" + ben.id);
            await page.getByRole("button", { name: "Set password" }).click();
            await page.getByLabel("New password", { exact: true }).fill(password);
            await page.getByLabel("Confirm new password").fill(password);
            await page.getByRole("checkbox", { name: "Temporary password" }).uncheck();
            await page.getByRole("dialog").getByRole("button", { name: "Set password", exact: true }).click();
            await expect(page.getByText("Password set successfully.")).toBeVisible();

            const [role] = await api.get<{ id: string }[]>("roles", { filterBy: 'object.code == "administrator"' });
            await api.patch("users/" + ben.id, { roleIds: [role!.id] });
            await personTab.web.signIn({ credentials: { username: ben.username, password } });

            return ben;
          });

          const group = { code: "lost_" + unique, displayName: "Lost access " + unique };
          const visitor = personTab.page;
          const entries = visitor.getByRole("navigation", { name: "Workspace navigation" });

          await test.step("And is filling in a new Group of the Instance", async () => {
            await visitor.goto("/instance/groups/new");
            await expect(entries.getByRole("link", { name: "Users", exact: true })).toBeVisible();
            await visitor.getByLabel(/^Name/).fill(group.displayName);
            await visitor.getByLabel(/^Code/).fill(group.code);
          });

          await test.step("When that access is taken away", async () => {
            await api.patch("users/" + person.id, { roleIds: [] });
          });

          await test.step("Then saving is refused and stores nothing", async () => {
            await visitor.getByRole("button", { name: "Add group", exact: true }).click();
            await expect(visitor.getByRole("alert").first()).toBeVisible();
            const stored = await api.get("groups", { filterBy: `object.code == "${group.code}"` });
            expect(stored).toEqual([]);
            expect(await personTab.api.send("POST", "groups", { data: group })).toMatchObject(refusal(403));
          });

          await test.step("And the pages of the Instance are closed with the next reading", async () => {
            await visitor.reload();
            await expect(visitor.getByRole("main").getByRole("alert")).toBeVisible();
            await expect(entries.getByRole("link", { name: "Users", exact: true })).toHaveCount(0);
            await expect(visitor.getByRole("button", { name: "Add group", exact: true })).toHaveCount(0);
            accepted(await api.send("GET", "users/" + person.id));
          });
        } finally {
          await personTab.context.close();
        }
      },
    );
  },
);
