import axe from "axe-core";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { DecidedUi } from "#/test/AllowedUi.tsx";
import "#/test/application-styles.ts";
import { FeatureTestProvider } from "#/test/FeatureTestProvider.tsx";
import { PeopleList } from "./PeopleList.tsx";
import { PersonDetail } from "./PersonDetail.tsx";
import { Browsers, Features } from "../../../../../test/tags";

// next/link reads build-time variables that only the Next.js compiler replaces.
vi.hoisted(() => Object.assign(globalThis, { process: { env: {} } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

afterEach(cleanup);

const nothing = { assigned: [], inherited: [] };
const ok = (data: unknown) => ({ ok: true, value: { success: true, data, meta: {} } });

/** The API names the Instance with null. */
// oxlint-disable-next-line unicorn/no-null
const nobody = null;

const organization = (id: string, name: string, status = "ACTIVE") => ({ id, key: id, name, status });

const acme = organization("acme", "Acme");
const globex = organization("globex", "Globex");
const initech = organization("initech", "Initech", "ARCHIVED");

const managing = ({ id, key, name, status }: ReturnType<typeof organization>) => ({
  id,
  key,
  name,
  archived: status === "ARCHIVED",
});

interface Setup {
  person?: object;
  /** `null` stands for the Instance. */
  managedBy?: ReturnType<typeof organization> | null;
  userId?: string;
  denied?: readonly string[];
  results?: readonly object[];
  list?: () => Promise<object>;
}

/** Opens the page of a person on a fake server that keeps who manages the account. */
function open({ person = {}, managedBy = acme, userId = "grace", denied = [], results = [], list }: Setup = {}) {
  let current: ReturnType<typeof organization> | undefined = managedBy ?? undefined;
  const queued = [...results];
  const organizations = [acme, globex, initech];

  const users = {
    get: async () =>
      ok({
        id: "ada",
        username: "ada",
        displayName: "Ada Lovelace",
        status: "ACTIVE",
        ...person,
        groups: nothing,
        roles: nothing,
        managingOrganization: current ? managing(current) : nobody,
      }),
    passwordPermission: async () => ({ ok: false, status: 403 }),
    effectiveStatements: async () => ok({ statements: [] }),
    setManagingOrganization: vi.fn(async (input: { organizationId: string | typeof nobody }) => {
      const result = (queued.shift() ?? { ok: true, value: { success: true } }) as { ok: boolean; now?: string };

      if (result.now) {
        current = organizations.find(({ id }) => id === result.now);
      }

      if (result.ok) {
        current = organizations.find(({ id }) => id === input.organizationId);
      }

      return result;
    }),
  };

  const screen = () => (
    <FeatureTestProvider sdk={{ users, organizations: { list: list ?? (async () => ok(organizations)) } }}>
      <DecidedUi denied={denied}>
        <PersonDetail id="ada" userId={userId} />
      </DecidedUi>
    </FeatureTestProvider>
  );

  render(screen());

  /** Opens the page anew against the same server, as a reload does. */
  const reload = () => {
    cleanup();
    render(screen());
  };

  return { save: users.setManagingOrganization, reload };
}

const card = () => page.getByRole("region", { name: "Managed by" });
const change = () => card().getByRole("button", { name: "Change" });
// Named, because WebKit can keep the popup of the chooser, also a dialog, while it closes.
const dialog = () => page.getByRole("dialog", { name: /Change who manages/ });
const chooser = () => dialog().getByRole("combobox", { name: "Managed by" });
const confirm = () => dialog().getByRole("button", { name: "Confirm change" });

async function choose(name: string) {
  await userEvent.click(chooser());
  await userEvent.click(page.getByRole("option", { name }));
}

const schema = async () => ok({ revision: "1", fields: [] });

const meta = (testcase: string) => ({ requirement: ["USER-UI-0010"], testcase: [testcase] });
const fine = { tags: [Features.People, Features.Organizations, Browsers.Fine] };

test(
  "shows who manages the account, marked when archived, or Instance administration",
  { ...fine, meta: meta("MANAGING-ORGANIZATION-TC-0033:EUGvq4JE") },
  async () => {
    open();
    await expect.element(card()).toMatchTextContent("Acme");
    await expect.element(card()).not.toMatchTextContent("Archived");
    cleanup();

    open({ managedBy: initech });
    await expect.element(card()).toMatchTextContent("Initech");
    await expect.element(card()).toMatchTextContent("Archived");
    cleanup();

    const { reload } = open({ managedBy: nobody });
    await expect.element(card()).toMatchTextContent("Instance administration");

    await userEvent.click(change());
    await choose("Globex");
    await userEvent.click(confirm());
    await expect.element(card()).toMatchTextContent("Globex");
    reload();
    await expect.element(card()).toMatchTextContent("Globex");
  },
);

test(
  "offers Change only to somebody who may set it, never for oneself, the System User or a retained person",
  {
    tags: [Features.People, Features.Organizations, Features.Access, Browsers.Fine],
    meta: meta("MANAGING-ORGANIZATION-TC-0034:_z7TX_cl"),
  },
  async () => {
    open();
    await expect.element(change()).toBeVisible();
    cleanup();

    for (const setup of [
      { denied: ["people.actions.set-managing-organization"] },
      { userId: "ada" },
      { person: { username: "system" } },
      { person: { status: "RETAINED" } },
    ]) {
      open(setup);
      await expect.element(card()).toMatchTextContent("Acme");
      await expect.element(change()).not.toBeInTheDocument();
      cleanup();
    }
  },
);

test(
  "offers the Instance and Organizations that are not archived and saves only after confirmation",
  {
    ...fine,
    meta: {
      requirement: ["USER-UI-0010"],
      testcase: ["MANAGING-ORGANIZATION-TC-0035:-YfQRhEn", "MANAGING-ORGANIZATION-TC-0043:DWhf7Y_U"],
    },
  },
  async () => {
    const { save } = open();
    await userEvent.click(change());
    await expect.element(confirm()).toBeDisabled();
    await userEvent.click(chooser());
    await expect.element(page.getByRole("option", { name: "Globex" })).toBeVisible();
    await expect.element(page.getByRole("option", { name: "Instance administration" })).toBeVisible();
    await expect.element(page.getByRole("option", { name: "Initech" })).not.toBeInTheDocument();
    await userEvent.click(page.getByRole("option", { name: "Globex" }));

    await expect.element(dialog()).toMatchTextContent("gives nobody access");
    await expect.element(dialog()).toMatchTextContent("Records, access, sessions and password stay as they are");
    await expect.element(dialog()).toMatchTextContent("Globex will list the account in its People.");
    await expect.element(dialog()).toMatchTextContent("Acme keeps listing it only if it has records or access there.");
    await choose("Instance administration");
    await expect.element(dialog()).not.toMatchTextContent("will list the account");
    await expect.element(dialog()).toMatchTextContent("Acme keeps listing it only if it has records or access there.");
    await userEvent.click(dialog().getByRole("button", { name: "Cancel" }));
    expect(save).not.toHaveBeenCalled();

    await userEvent.click(change());
    await choose("Globex");
    await userEvent.click(confirm());

    await expect.element(dialog()).not.toBeInTheDocument();
    await expect.element(card()).toMatchTextContent("Globex");
    expect(save.mock.calls).toEqual([[{ id: "ada", organizationId: "globex", expectedOrganizationId: "acme" }]]);
  },
);

test(
  "explains an outdated value, shows the current one and saves nothing until confirmed again",
  { ...fine, meta: meta("MANAGING-ORGANIZATION-TC-0036:NeG4DTie") },
  async () => {
    const { save } = open({ managedBy: nobody, results: [{ ok: false, status: 409, now: "acme" }] });
    await userEvent.click(change());
    await choose("Globex");
    await userEvent.click(confirm());

    await expect.element(dialog().getByRole("alert")).toMatchTextContent("changed this in the meantime");
    await expect.element(dialog()).toMatchTextContent("Currently: Acme");
    expect(save).toHaveBeenCalledTimes(1);

    await userEvent.click(confirm());
    await expect.element(dialog()).not.toBeInTheDocument();
    expect(save.mock.calls[1]).toEqual([{ id: "ada", organizationId: "globex", expectedOrganizationId: "acme" }]);
  },
);

test(
  "keeps the choice after a refusal, says why, sends once while saving and can be tried again",
  { ...fine, meta: meta("MANAGING-ORGANIZATION-TC-0037:bxjXUxDb") },
  async () => {
    const { save } = open({
      results: [
        { ok: false, status: 403 },
        { ok: false, status: 422 },
        { ok: false, status: 500 },
      ],
    });

    await userEvent.click(change());
    await choose("Globex");
    await userEvent.dblClick(confirm());

    await expect.element(dialog().getByRole("alert")).toMatchTextContent("You may not change");
    await expect.element(chooser()).toMatchTextContent("Globex");
    // The page behind the dialog still shows what is saved.
    await expect.element(dialog()).toMatchTextContent("Currently: Acme");
    expect(save).toHaveBeenCalledTimes(1);

    await userEvent.click(confirm());
    await expect.element(dialog().getByRole("alert")).toMatchTextContent("beyond the Global baseline");
    await userEvent.click(confirm());
    await expect.element(dialog().getByRole("alert")).toMatchTextContent("Unable to change");
    await userEvent.click(confirm());
    await expect.element(dialog()).not.toBeInTheDocument();
    await expect.element(card()).toMatchTextContent("Globex");
  },
);

test(
  "works with the keyboard alone, has no accessibility violation and returns focus",
  { ...fine, meta: meta("MANAGING-ORGANIZATION-TC-0038:GNyy9Vco") },
  async () => {
    const { save } = open();
    await expect.element(change()).toBeVisible();
    (change().element() as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");
    await expect.element(chooser()).toBeVisible();
    (chooser().element() as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard("Globex");
    await userEvent.keyboard("{Enter}");
    await expect.element(confirm()).toBeEnabled();
    // Contrast is only meaningful once the opening and enabling transitions are over.
    await Promise.all(document.getAnimations().map((animation) => animation.finished));
    const report = await axe.run(document.body);
    expect(report.violations).toEqual([]);
    await userEvent.keyboard("{Escape}");
    await expect.element(dialog()).not.toBeInTheDocument();
    await expect.element(change()).toHaveFocus();
    expect(save).not.toHaveBeenCalled();

    await userEvent.keyboard("{Enter}");
    (chooser().element() as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard("Globex");
    await userEvent.keyboard("{Enter}");
    (confirm().element() as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");
    await expect.element(card()).toMatchTextContent("Globex");
    await expect.element(change()).toHaveFocus();
    expect(save).toHaveBeenCalledTimes(1);
  },
);

test(
  "on a narrow screen the choice, the summary and both buttons are reached by tapping without sideways scrolling",
  {
    tags: [Features.People, Features.Organizations, Browsers.Touch],
    meta: meta("MANAGING-ORGANIZATION-TC-0039:uRPZvHJj"),
  },
  async () => {
    await page.viewport(320, 700);
    const { save } = open();
    await userEvent.click(change());
    await choose("Globex");

    for (const element of [chooser(), confirm(), dialog().getByRole("button", { name: "Cancel" })]) {
      const { left, right } = element.element().getBoundingClientRect();
      expect(left).toBeGreaterThanOrEqual(0);
      expect(right).toBeLessThanOrEqual(window.innerWidth);
    }
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    const box = dialog().element();
    expect(box.scrollWidth).toBeLessThanOrEqual(box.clientWidth);
    await expect.element(dialog().getByText("Globex will list the account in its People.")).toBeVisible();
    await userEvent.click(confirm());
    await expect.element(card()).toMatchTextContent("Globex");
    expect(save).toHaveBeenCalledTimes(1);
  },
);

test(
  "the Basic filter of the Users list chooses an Organization at Managed by, applies it and clears it",
  {
    tags: [Features.People, Features.Organizations, Browsers.Fine],
    meta: { requirement: ["USER-UI-0001"], testcase: ["MANAGING-ORGANIZATION-TC-0041:wgoJsNhY"] },
  },
  async () => {
    const list = vi.fn(async () => ({
      ok: true,
      value: {
        success: true,
        data: [{ id: "ada", username: "ada", displayName: "Ada Lovelace", status: "ACTIVE" }],
        meta: { pagination: { offset: { currentPage: 1, pageSize: 20, totalItems: 1, totalPages: 1 } } },
      },
    }));

    const lastInput = () => (list.mock.calls as unknown[][]).at(-1)?.[0];

    render(
      <FeatureTestProvider
        sdk={{ users: { list }, language: { schema }, organizations: { list: async () => ok([acme, globex]) } }}
      >
        <DecidedUi>
          <PeopleList userId="grace" />
        </DecidedUi>
      </FeatureTestProvider>,
    );

    await userEvent.click(page.getByRole("button", { name: "Filter", exact: true }));
    await userEvent.click(page.getByRole("combobox", { name: "Managed by" }));
    await userEvent.click(page.getByRole("option", { name: "Globex" }));
    await userEvent.click(page.getByRole("button", { name: "Apply filters" }));

    await vi.waitFor(() =>
      expect(list).toHaveBeenLastCalledWith(
        expect.objectContaining({ basic: { managedBy: "globex" } }),
        expect.anything(),
      ),
    );

    // With a filter applied the button also counts it.
    await userEvent.click(page.getByRole("button", { name: /^Filter/ }).first());
    await userEvent.click(page.getByRole("combobox", { name: "Managed by" }));
    await userEvent.click(page.getByRole("option", { name: "Any Organization" }));
    await userEvent.click(page.getByRole("button", { name: "Apply filters" }));
    await vi.waitFor(() => expect(lastInput()).not.toHaveProperty("basic"));
  },
);

test(
  "Organizations that cannot be read are offered again, and the Instance can still be chosen",
  { ...fine, meta: meta("MANAGING-ORGANIZATION-TC-0044:Vr1IXAey") },
  async () => {
    let reads = 0;
    open({ list: async () => (reads++ === 0 ? { ok: false, status: 500 } : ok([acme, globex])) });
    await userEvent.click(change());
    await expect.element(dialog().getByRole("alert")).toMatchTextContent("Unable to load the Organizations.");
    await userEvent.click(chooser());
    await userEvent.click(page.getByRole("option", { name: "Instance administration" }));

    await userEvent.click(dialog().getByRole("button", { name: "Try again" }));
    await userEvent.click(chooser());
    await expect.element(page.getByRole("option", { name: "Globex" })).toBeVisible();
  },
);
