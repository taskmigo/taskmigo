import type { Organization } from "@taskmigo/protocol";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render } from "@testing-library/react";
import { useSyncExternalStore, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { UnsavedChangesProvider } from "#/app/(authenticated)/UnsavedChangesProvider.tsx";
import InstanceGroupsPage from "#/app/(authenticated)/(workspace)/instance/groups/page.tsx";
import NewInstanceGroupPage from "#/app/(authenticated)/(workspace)/instance/groups/new/page.tsx";
import InstanceRolesPage from "#/app/(authenticated)/(workspace)/instance/roles/page.tsx";
import OrganizationGroupsPage from "#/app/(authenticated)/(workspace)/org/[organizationKey]/(access)/groups/page.tsx";
import NewOrganizationGroupPage from "#/app/(authenticated)/(workspace)/org/[organizationKey]/(access)/groups/new/page.tsx";
import OrganizationMembersPage from "#/app/(authenticated)/(workspace)/org/[organizationKey]/(access)/members/page.tsx";
import OrganizationAccessLayout from "#/app/(authenticated)/(workspace)/org/[organizationKey]/(access)/layout.tsx";
import OrganizationRolesPage from "#/app/(authenticated)/(workspace)/org/[organizationKey]/(access)/roles/page.tsx";
import WorkLayout from "#/app/(authenticated)/(workspace)/org/[organizationKey]/layout.tsx";
import { WorkspaceSettings } from "#/app/(authenticated)/(workspace)/settings/WorkspaceSettings.tsx";
import { PeopleList } from "#/features/identity/PeopleList.tsx";
import { UIAccessNotice } from "#/features/shared/ui-access/UiAccessNotice.tsx";
import { HostShutdownContext } from "#/internal/runtime/connection/connection-context.ts";
import { WorkLink } from "#/internal/runtime/organization/WorkLink.tsx";
import { UI_MANIFEST_VERSION } from "#/internal/shared/ui-access/ui-resources.generated.ts";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { OrganizationProvider } from "./OrganizationProvider.tsx";
import { OrganizationSwitcher } from "./OrganizationSwitcher.tsx";
import { useWorkspaceScope } from "./use-destinations.ts";
import { WorkspaceUIAccess } from "./WorkspaceUiAccess.tsx";
import { Browsers, Features } from "../../../../../../test/tags";

const address = vi.hoisted(() => {
  // next/link reads build-time variables that only the Next.js compiler replaces.
  Object.assign(globalThis, { process: { env: {} } });
  const listeners = new Set<() => void>();

  return {
    current: "/instance/groups",
    go(next: string) {
      this.current = next;
      for (const listener of listeners) {
        listener();
      }
    },
    subscribe(listener: () => void) {
      listeners.add(listener);

      return () => listeners.delete(listener);
    },
  };
});

const useAddress = () =>
  useSyncExternalStore(
    (listener) => address.subscribe(listener),
    () => address.current,
  );

const push = vi.hoisted(() => vi.fn<(href: string) => void>());

vi.mock("next/navigation", () => ({
  usePathname: () => useAddress(),
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push, replace: push }),
}));

// Links lead to the stand-in address bar, because following one would leave the test page.
globalThis.addEventListener("click", (event) => {
  const link = event.target instanceof Element && event.target.closest("a");
  if (link) {
    event.preventDefault();
    address.go(link.getAttribute("href")!);
  }
});

vi.mock("#/internal/runtime/session/session-recovery.ts", () => ({
  recoverExpiredSession: () => false,
  useSessionRecovery: () => () => false,
}));

const ok = (data: unknown) => ({
  ok: true,
  value: {
    success: true,
    data,
    meta: {
      pagination: {
        offset: { currentPage: 1, pageSize: 20, totalItems: Array.isArray(data) ? data.length : 0, totalPages: 1 },
      },
    },
  },
});

const acme: Organization = {
  id: "11111111-1111-4111-8111-111111111111",
  key: "acme",
  name: "Acme",
  status: "ACTIVE",
};

/** The Group of each place is named after it. */
const groupOf = (organizationId: string | undefined) => {
  const name = organizationId ? "Acme group" : "Instance group";

  return { id: name, code: name, displayName: name, managed: false };
};

interface Scoped {
  accessScope?: { organizationId: string };
}

const roleOf = (organizationId: string | undefined) => {
  const name = organizationId ? "Acme role" : "Instance role";

  return { id: name, code: name, displayName: name, managed: false };
};

/** The one person of each place. */
const instancePeople = [{ id: "ida", username: "ida", displayName: "Ida Instance", status: "ACTIVE" }];

const members = [
  { userId: "oren", username: "oren", displayName: "Oren Acme", engagements: [], groups: [], roles: [] },
];

const listUsers = vi.fn<() => Promise<unknown>>();
const listMembers = vi.fn<() => Promise<unknown>>();
const listGroups = vi.fn<(input: Scoped) => Promise<unknown>>();
const listRoles = vi.fn(async ({ accessScope }: Scoped) => ok([roleOf(accessScope?.organizationId)]));
const createGroup = vi.fn<(input: Scoped) => Promise<unknown>>();
const deleteGroup = vi.fn<(input: Scoped) => Promise<unknown>>();
const decide = vi.fn<(input: { organizationId?: string }) => Promise<unknown>>();

const sdk = {
  groups: { list: listGroups, create: createGroup, delete: deleteGroup },
  roles: { list: listRoles },
  statements: {},
  users: { list: listUsers },
  grants: {},
  organizationPeople: { list: listMembers },
  organizationDirectory: {},
  language: { schema: async () => ok({ revision: "1", fields: [] }) },
  tickets: {},
  ticketTypes: {},
  ticketDiscussions: {},
  ticketFields: {},
  // A second Organization, so that the switcher is there also while the Instance is not offered.
  organizations: {
    available: async () =>
      ok([
        acme,
        { ...acme, id: "22222222-2222-4222-8222-222222222222", key: "beta", name: "Beta" },
        { ...acme, id: "33333333-3333-4333-8333-333333333333", key: "old", name: "Old", status: "ARCHIVED" },
      ]),
  },
  projects: { available: async () => ok([]), availableAt: async () => ok([]) },
  uiAccess: { get: decide },
};

vi.mock("#/internal/runtime/connection/SdkConnectionProvider.tsx", () => ({
  useConnection: () => ({ status: "ready", sdk }),
}));

// The image of the client is built without the server and type-checks the tests too, so the manifest is not imported by
// name: there the pattern matches nothing.
const [manifest] = Object.values(
  import.meta.glob<{ resources: { id: string; context: string }[] }>(
    "../../../../../../../server/apps/web/src/main/resources/ui/ui-resources.json",
    { eager: true, import: "default" },
  ),
);

const partsOf = (organizationId: string | undefined) =>
  manifest!.resources
    .filter(({ context }) => context === (organizationId ? "organization" : "instance"))
    .map(({ id }) => id);

const decisions = (allowed: string[]) => ok({ manifestVersion: UI_MANIFEST_VERSION, allowed });

const showEverything = () =>
  decide.mockImplementation(async ({ organizationId }) => decisions(partsOf(organizationId)));

beforeEach(async () => {
  await page.viewport(1440, 900);
  address.go("/instance/groups");
  push.mockReset().mockImplementation((href) => address.go(href));
  showEverything();
  listGroups.mockReset().mockImplementation(async ({ accessScope }) => ok([groupOf(accessScope?.organizationId)]));
  createGroup.mockReset();
  listUsers.mockReset().mockResolvedValue(ok(instancePeople));
  listMembers.mockReset().mockResolvedValue(ok(members));
  deleteGroup.mockReset().mockResolvedValue(ok({}));
});

afterEach(cleanup);

/** Shows the pages that the User can open. */
function Menu() {
  const { items = [] } = useWorkspaceScope();

  return (
    <nav aria-label="Pages">
      {items.map(({ href, label }) => (
        <WorkLink key={href} href={href}>
          {label}
        </WorkLink>
      ))}
    </nav>
  );
}

const pages: Record<string, () => ReactNode> = {
  "/instance/groups": InstanceGroupsPage,
  "/instance/groups/new": NewInstanceGroupPage,
  "/instance/roles": InstanceRolesPage,
  // The route file of the Users reads the session on the server.
  "/instance/users": () => <PeopleList userId="me" />,
  "/instance/settings": WorkspaceSettings,
  "/org/acme/groups": OrganizationGroupsPage,
  "/org/acme/groups/new": NewOrganizationGroupPage,
  "/org/acme/roles": OrganizationRolesPage,
  "/org/acme/members": OrganizationMembersPage,
  "/org/old/groups": OrganizationGroupsPage,
  "/org/nope/groups": OrganizationGroupsPage,
  "/org/acme/settings": WorkspaceSettings,
};

/** The route file of the address, inside the layouts that the router puts around it. */
function Place() {
  const path = useAddress();
  const Content = pages[path]!;

  if (path.startsWith("/instance/")) {
    return <Content />;
  }

  return (
    <WorkLayout>
      {path.endsWith("/settings") ? (
        <Content />
      ) : (
        <OrganizationAccessLayout>
          <Content />
        </OrganizationAccessLayout>
      )}
    </WorkLayout>
  );
}

function open(path = "/instance/groups", guard: (children: ReactNode) => ReactNode = (children) => children) {
  address.go(path);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  render(
    <IntlTestProvider>
      <QueryClientProvider client={client}>
        <SDKProvider sdk={sdk as never}>
          <HostShutdownContext value={() => {}}>
            <DialogScope>
              {guard(
                <OrganizationProvider>
                  <WorkspaceUIAccess>
                    <OrganizationSwitcher />
                    <Menu />
                    <UIAccessNotice />
                    <main>
                      <Place />
                    </main>
                  </WorkspaceUIAccess>
                </OrganizationProvider>,
              )}
            </DialogScope>
          </HostShutdownContext>
        </SDKProvider>
      </QueryClientProvider>
    </IntlTestProvider>,
  );
}

const go = (path: string) => act(() => address.go(path));
const text = (name: string, options?: { exact: boolean }) => page.getByText(name, options);
const button = (name: string) => page.getByRole("button", { name });
const main = () => page.getByRole("main");
const row = (name: string, options?: { exact: boolean }) => page.getByRole("link", { name, ...options });

const pagesOfMenu = (options?: { exact: boolean }) =>
  page
    .getByRole("navigation", { name: "Pages", ...options })
    .getByRole("link")
    .elements()
    .map((link) => link.getAttribute("href"));

const hrefsOfMain = () =>
  main()
    .getByRole("link")
    .elements()
    .map((link) => link.getAttribute("href"));

/** A request that is answered when the test says so. */
function later() {
  let answer!: (value: unknown) => void;

  const promise = new Promise<unknown>((resolve) => {
    answer = resolve;
  });

  return { promise, answer };
}

const instanceEntry = (options?: { exact: boolean }) =>
  page.getByRole("link", { name: "Instance administration", ...options });

test(
  "with an organization selected, neither the navigation nor Settings offers a page of the Instance",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["WORKSPACE-UI-0002", "WORKSPACE-UI-0005"], testcase: ["WORKSPACE-TC-0216:7v0KmozK"] },
  },
  async () => {
    open("/org/acme/settings");
    await expect.poll(() => hrefsOfMain().length).toBeGreaterThan(0);

    await expect.poll(() => pagesOfMenu().length).toBeGreaterThan(0);
    for (const href of [...pagesOfMenu(), ...hrefsOfMain()]) {
      expect(href).toMatch(/^\/org\/acme\//);
    }
  },
);

test.each(["/instance/groups", "/instance/roles", "/instance/settings"])(
  "somebody shown no page of the Instance is refused %s and reads nothing there",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { testcase: ["WORKSPACE-TC-0235:Y7yCsXD8"] },
  },
  async (path) => {
    decide.mockImplementation(async ({ organizationId }) => decisions(organizationId ? partsOf(organizationId) : []));

    open(path);

    await expect.element(main().getByText("You do not have access to this page.")).toBeVisible();
    expect(hrefsOfMain()).toEqual([]);
    expect(listGroups).not.toHaveBeenCalled();
    expect(listRoles).not.toHaveBeenCalled();
  },
);

test(
  "somebody shown only some pages of the Instance finds exactly those",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-BR-0039", "WORKSPACE-UI-0002"], testcase: ["WORKSPACE-TC-0217:slsNfRDb"] },
  },
  async () => {
    decide.mockImplementation(async ({ organizationId }) =>
      decisions(organizationId ? ["tickets.page"] : ["people.page", "groups.page"]),
    );

    open();
    await expect.element(row("Instance group")).toBeVisible();

    await expect.poll(() => pagesOfMenu()).toEqual(["/instance/users", "/instance/groups"]);
    // The operation of Roles answers this person, which shows nothing by itself.
    go("/instance/roles");
    await expect.element(main().getByRole("alert")).toBeVisible();
    await expect.poll(() => pagesOfMenu()).toEqual(["/instance/users", "/instance/groups"]);
    go("/instance/settings");
    await expect.poll(hrefsOfMain).toEqual([]);
  },
);

test(
  "no page of the Instance is offered while decisions are read or cannot be read, and a retry offers them",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-BR-0039", "AUTHORIZATION-UI-0007"], testcase: ["WORKSPACE-TC-0220:O637QUCi"] },
  },
  async () => {
    const first = later();

    decide.mockImplementation(async ({ organizationId }) =>
      organizationId ? decisions(partsOf(organizationId)) : first.promise,
    );

    open();
    await userEvent.click(button("Instance administration"));
    await expect.element(page.getByRole("list", { name: "Organizations" })).toBeVisible();
    await expect.element(instanceEntry({ exact: false })).not.toBeInTheDocument();
    expect(pagesOfMenu({ exact: false })).toEqual([]);
    expect(listGroups).not.toHaveBeenCalled();

    act(() => first.answer({ ok: false, status: 500 }));

    await expect.element(button("Try again").first()).toBeVisible();
    await expect.element(instanceEntry({ exact: false })).not.toBeInTheDocument();
    expect(pagesOfMenu({ exact: false })).toEqual([]);
    expect(listGroups).not.toHaveBeenCalled();

    showEverything();
    await userEvent.keyboard("{Escape}");
    await userEvent.click(button("Try again").first());

    await expect.element(row("Instance group")).toBeVisible();
    await expect.poll(() => pagesOfMenu()).toContain("/instance/groups");
  },
);

/** Searches the list of the address: the members have a search box, the other lists a filter. */
async function search(path: string) {
  if (path === "/org/acme/members") {
    await userEvent.fill(main().getByRole("searchbox"), "zed");

    return;
  }

  await userEvent.click(button("Filter"));
  const form = page.getByRole("form", { name: / filters$/ });
  await userEvent.fill(form.getByRole("textbox").first(), "zed");
  await userEvent.click(form.getByRole("button", { name: "Apply filters" }));
}

const mixing = { meta: { testcase: ["WORKSPACE-TC-0223:UT6DPg6t"] } };

describe(
  "nothing of one scope appears in the other",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["WORKSPACE-UI-0010"] },
  },
  () => {
    test.each([
      ["/instance/groups", "Instance group", "/org/acme/groups", "Acme group"],
      ["/org/acme/groups", "Acme group", "/instance/groups", "Instance group"],
    ])("from %s: no row or selection, also while loading", mixing, async (from, before, to, after) => {
      open(from);
      await userEvent.click(page.getByRole("checkbox", { name: "Select " + before }));
      await expect.element(text("1 selected")).toBeVisible();
      const next = later();
      listGroups.mockImplementation(() => next.promise);

      go(to);

      await expect.element(row(before, { exact: false })).not.toBeInTheDocument();
      await expect.element(text("1 selected", { exact: false })).not.toBeInTheDocument();
      act(() => next.answer(ok([groupOf(to.startsWith("/org/") ? acme.id : undefined)])));
      await expect.element(row(after)).toBeVisible();
      await expect.element(text("0 selected")).toBeVisible();
      await expect.element(row(before, { exact: false })).not.toBeInTheDocument();
    });

    test.each([
      ["/instance/roles", "Instance role", "/org/acme/roles", "Acme role"],
      ["/org/acme/roles", "Acme role", "/instance/roles", "Instance role"],
    ])("from %s: no Role of the other scope", mixing, async (from, before, to, after) => {
      open(from);
      await expect.element(row(before)).toBeVisible();

      go(to);

      await expect.element(row(after)).toBeVisible();
      await expect.element(row(before, { exact: false })).not.toBeInTheDocument();
    });

    test.each([
      ["/instance/users", "Ida Instance", "/org/acme/members", "Oren Acme"],
      ["/org/acme/members", "Oren Acme", "/instance/users", "Ida Instance"],
    ])("from %s: none of its people, also when their answer arrives late", mixing, async (from, before, to, after) => {
      const old = later();
      const answerOfFrom = from.startsWith("/instance/") ? listUsers : listMembers;
      answerOfFrom.mockImplementationOnce(() => old.promise);

      open(from);
      await expect.poll(() => answerOfFrom.mock.calls.length).toBe(1);
      go(to);
      await expect.element(text(after).first()).toBeVisible();
      await act(async () => old.answer(ok(from.startsWith("/instance/") ? instancePeople : members)));

      await expect.element(text(after).first()).toBeVisible();
      await expect.element(text(before, { exact: false })).not.toBeInTheDocument();
    });

    test("a selection and a count of the Users are gone among the members", mixing, async () => {
      open("/instance/users");
      await userEvent.click(page.getByRole("checkbox", { name: "Select Ida Instance" }));
      await expect.element(text("1 selected")).toBeVisible();

      go("/org/acme/members");
      await expect.element(text("Oren Acme").first()).toBeVisible();

      await expect.element(text("Ida Instance", { exact: false })).not.toBeInTheDocument();
      await expect.element(text("1 selected", { exact: false })).not.toBeInTheDocument();
      go("/instance/users");
      await expect.element(text("0 selected")).toBeVisible();
    });

    test.each([
      ["/instance/users", "/org/acme/members"],
      ["/org/acme/members", "/instance/users"],
    ])("from %s: its search is not carried to %s", mixing, async (from, to) => {
      const reads = [listUsers, listMembers];

      const searched = () =>
        reads.flatMap(({ mock }) => mock.calls).filter((call) => JSON.stringify(call).includes("zed"));

      open(from);
      await search(from);

      await expect.poll(() => searched().length).toBeGreaterThan(0);

      for (const read of reads) {
        read.mockClear();
      }

      go(to);
      await expect.poll(() => reads.some(({ mock }) => mock.calls.length > 0)).toBe(true);
      go(from);
      await expect.poll(() => reads.filter(({ mock }) => mock.calls.length > 0).length).toBeGreaterThan(0);

      expect(searched()).toEqual([]);
    });

    test.each([["/org/acme/groups", "Acme group", "/instance/groups", "Instance group"]])(
      "an old answer of %s that arrives late is not shown",
      mixing,
      async (from, before, to, after) => {
        const old = later();

        listGroups.mockImplementation(async ({ accessScope }) => (accessScope ? old.promise : ok([groupOf("")])));

        open(from);
        await expect.poll(() => listGroups.mock.calls.length).toBe(1);
        go(to);
        await expect.element(row(after)).toBeVisible();
        await act(async () => old.answer(ok([groupOf(acme.id)])));

        await expect.element(row(after)).toBeVisible();
        await expect.element(row(before, { exact: false })).not.toBeInTheDocument();
      },
    );

    test("an old answer that arrives late is not shown", mixing, async () => {
      const old = later();

      listGroups.mockImplementation(async ({ accessScope }) =>
        accessScope ? ok([groupOf(accessScope.organizationId)]) : old.promise,
      );

      open();
      await expect.poll(() => listGroups.mock.calls.length).toBe(1);

      go("/org/acme/groups");
      await expect.element(row("Acme group")).toBeVisible();
      await act(async () => old.answer(ok([groupOf("")])));

      await expect.element(row("Acme group")).toBeVisible();
      await expect.element(row("Instance group", { exact: false })).not.toBeInTheDocument();
    });

    test.each([
      ["/instance/groups", "Instance group", "/org/acme/groups"],
      ["/org/acme/groups", "Acme group", "/instance/groups"],
    ])(
      "a dialog that was open on %s closes and changes nothing",
      { meta: { testcase: ["WORKSPACE-TC-0224:RW1Prgdn"] } },
      async (from, name, to) => {
        open(from);
        await userEvent.click(page.getByRole("checkbox", { name: "Select " + name }));
        await userEvent.click(button("Delete"));
        const dialog = page.getByRole("alertdialog");
        await expect.element(dialog).toBeVisible();

        // Back and Forward change the address without a click.
        go(to);

        await expect.element(dialog).not.toBeInTheDocument();
        expect(deleteGroup).not.toHaveBeenCalled();
      },
    );

    const late = { meta: { testcase: ["WORKSPACE-TC-0225:XdFaQfiU"] } };

    test(
      "a change that was sent before switching is stored where it was entered and moves nobody back",
      late,
      async () => {
        const saved = later();
        createGroup.mockImplementation(() => saved.promise);
        open("/org/acme/groups/new");
        await userEvent.fill(page.getByRole("textbox", { name: /^Name/ }), "Support");
        await userEvent.fill(page.getByRole("textbox", { name: /^Code/ }), "support");
        await userEvent.click(button("Add group"));
        await expect.poll(() => createGroup.mock.calls.length).toBe(1);

        go("/instance/groups");
        await expect.element(row("Instance group")).toBeVisible();
        await act(async () => saved.answer(ok({ id: "support" })));

        expect(createGroup.mock.lastCall![0].accessScope).toEqual({ organizationId: acme.id });
        expect(address.current).toBe("/instance/groups");
        expect(push).not.toHaveBeenCalled();
      },
    );
  },
);

test.each([
  ["/org/acme/groups/new", "Organization: Acme", "Instance administration", "/instance/groups"],
  ["/instance/groups/new", "Instance administration", "Acme", "/org/acme/groups"],
])(
  "switching away from unsaved changes on %s asks first, and Keep editing keeps them",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["WORKSPACE-UI-0007"], testcase: ["WORKSPACE-TC-0227:3taLytEI"] },
  },
  async (from, switcher, choice) => {
    open(from, (children) => <UnsavedChangesProvider>{children}</UnsavedChangesProvider>);
    const name = page.getByRole("textbox", { name: /^Name/ });
    await userEvent.fill(name, "Support");

    await userEvent.click(button(switcher));
    await userEvent.click(page.getByRole("link", { name: new RegExp("^" + choice) }));
    const leaving = page.getByRole("alertdialog", { name: "Leave without saving?" });
    await userEvent.click(leaving.getByRole("button", { name: "Keep editing" }));

    await expect.element(leaving).not.toBeInTheDocument();
    expect(address.current).toBe(from);
    await expect.element(name).toHaveValue("Support");
  },
);

test.each([
  ["/org/old/groups", "Organization: Old"],
  ["/org/nope/groups", "Organization: Unknown organization"],
])(
  "from %s the Instance can be entered, where nothing is read-only",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["WORKSPACE-UI-0010"], testcase: ["WORKSPACE-TC-0229:b4cbWKBW"] },
  },
  async (from, switcher) => {
    open(from);
    await userEvent.click(button(switcher));
    await userEvent.click(instanceEntry());

    await expect.element(text("Ida Instance").first()).toBeVisible();
    expect(address.current).toBe("/instance/users");
    await expect.element(page.getByText(/organization is archived/)).not.toBeInTheDocument();
    await expect.element(page.getByRole("link", { name: "Add user" })).toBeVisible();
    await expect.element(button("Delete")).toBeInTheDocument();
  },
);

test(
  "while the decisions of the Organization cannot be read, the Instance keeps its pages and offers none of the Organization",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-BR-0039", "AUTHORIZATION-UI-0007"], testcase: ["WORKSPACE-TC-0234:mziIXepW"] },
  },
  async () => {
    decide.mockImplementation(async ({ organizationId }) =>
      organizationId ? { ok: false, status: 500 } : decisions(partsOf(organizationId)),
    );

    open();
    await expect.element(row("Instance group")).toBeVisible();
    await expect.element(button("Try again").first()).toBeVisible();

    await expect.poll(() => pagesOfMenu()).toContain("/instance/users");
    expect(pagesOfMenu({ exact: false }).filter((href) => !href!.startsWith("/instance/"))).toEqual([]);
  },
);
