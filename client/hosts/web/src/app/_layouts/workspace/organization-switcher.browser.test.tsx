import type { AvailableProject, Organization } from "@taskmigo/protocol";
import { SDKProvider, useSDK } from "@taskmigo/sdk-react";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render } from "@testing-library/react";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { afterEach, beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { UnsavedChangesProvider } from "#/app/(authenticated)/UnsavedChangesProvider.tsx";
import { WorkspaceSettings } from "#/app/(authenticated)/(workspace)/settings/WorkspaceSettings.tsx";
import { OrganizationList } from "#/features/organization/OrganizationList.tsx";
import { refreshOrganizations } from "#/features/organization/organization-queries.ts";
import { TicketFieldCreateForm } from "#/features/ticketing/ticket-fields/TicketFieldCreateForm.tsx";
import { useTicketFields } from "#/features/ticketing/ticket-fields/ticket-field-queries.ts";
import { HostShutdownContext } from "#/internal/runtime/connection/connection-context.ts";
import { WorkLink } from "#/internal/runtime/organization/WorkLink.tsx";
import { useReadOnlyWork } from "#/internal/runtime/organization/work-organization.ts";
import { useErrorText } from "#/internal/shared/resources/use-error-text.ts";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { OrganizationProvider } from "./OrganizationProvider.tsx";
import { OrganizationScope, ProjectScope } from "./OrganizationScope.tsx";
import { OrganizationSwitcher } from "./OrganizationSwitcher.tsx";
import { UI_MANIFEST_VERSION } from "#/internal/shared/ui-access/ui-resources.generated.ts";
import { useWorkspaceScope } from "./use-destinations.ts";
import { WorkspaceUIAccess } from "./WorkspaceUiAccess.tsx";
import { Browsers, Features } from "../../../../../../test/tags";

/** Stands in for the address bar, because a component test has no Next.js router. */
const address = vi.hoisted(() => {
  // next/link reads build-time variables that only the Next.js compiler replaces.
  Object.assign(globalThis, { process: { env: {} } });
  const listeners = new Set<() => void>();

  return {
    current: "/org/default/ticket-fields",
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

vi.mock("next/navigation", () => ({
  usePathname: () => useAddress().split("?")[0],
  useSearchParams: () => new URLSearchParams(useAddress().split("?")[1]),
  useRouter: () => ({ push: (to: string) => address.go(to), replace: (to: string) => address.go(to) }),
}));

// Links lead to the stand-in address bar, because following one would leave the test page.
globalThis.addEventListener("click", (event) => {
  const link = event.target instanceof Element && event.target.closest("a");
  if (link) {
    event.preventDefault();
    address.go(link.getAttribute("href")!);
  }
});

const ok = (data: unknown) => ({ ok: true, value: { success: true, data, meta: {} } });

const organization = (key: string, id: string, change: Partial<Organization> = {}): Organization => ({
  id,
  key,
  name: key,
  status: "ACTIVE",
  ...change,
});

const standard = organization("Default", "00000000-0000-5000-8000-000000000001");
const acme = organization("Acme", "11111111-1111-4111-8111-111111111111");
const vietnam = organization("Vietnam", "22222222-2222-4222-8222-222222222222", { parentId: acme.id });
const old = organization("Old", "33333333-3333-4333-8333-333333333333", { status: "ARCHIVED" });

const projectOfAcme = (key: string, id: string): AvailableProject => ({
  id,
  key: key.toLowerCase(),
  name: key,
  status: "ACTIVE",
  organization: { id: acme.id, key: "acme", name: "Acme" },
});

const website = projectOfAcme("Website", "44444444-4444-4444-8444-444444444444");
const mobile = projectOfAcme("Mobile", "88888888-8888-4888-8888-888888888888");

const names = new Map(
  [undefined, standard, acme, vietnam, old, website, mobile].map((item) => [item?.id, item?.name ?? "Default"]),
);

/** The Fields of an Organization or a Project are named after it. */
const fieldsOf = (id?: string) => {
  const name = names.get(id);

  return name ? ok([{ id: name, key: name, labels: { en: name } }]) : { ok: false, status: 404 };
};

const sdk = {
  groups: {},
  roles: {},
  statements: {},
  grants: {},
  organizationPeople: {},
  organizationDirectory: {},
  language: {},
  tickets: {},
  ticketTypes: {},
  ticketDiscussions: {},
  ticketFields: {
    create: vi.fn<(input: { organizationId?: string }) => Promise<unknown>>(),
    list: vi.fn(async ({ organizationId, projectId }: { organizationId?: string; projectId?: string }) =>
      fieldsOf(projectId ?? organizationId),
    ),
  },
  organizations: { available: vi.fn(async () => ok([vietnam, old, standard, acme])) },
  projects: { available: vi.fn(async () => ok([])), availableAt: vi.fn(async (_input: object) => ok([])) },
  projectMembers: { list: vi.fn(async (_input: object) => ok([])) },
  uiAccess: { get: vi.fn<(input: { organizationId?: string; projectId?: string }) => Promise<unknown>>() },
};

vi.mock("#/internal/runtime/connection/SdkConnectionProvider.tsx", () => ({
  useConnection: () => ({ status: "ready", sdk }),
}));

vi.mock("#/internal/runtime/session/session-recovery.ts", () => ({ recoverExpiredSession: () => false }));

const decisions = (allowed: string[]) => ok({ manifestVersion: UI_MANIFEST_VERSION, allowed });

// The image of the client is built without the server and type-checks the tests too, so the manifest is not imported by
// name: there the pattern matches nothing.
const [manifest] = Object.values(
  import.meta.glob<{ resources: { id: string; context: string }[] }>(
    "../../../../../../../server/apps/web/src/main/resources/ui/ui-resources.json",
    { eager: true, import: "default" },
  ),
);

/** Every declared part of the access scope that is asked about: a Project, an Organization, or the Instance. */
const partsOf = (organizationId: string | undefined, projectId?: string) => {
  const within = organizationId ? "organization" : "instance";
  // Organizations and Projects show the parts of work alike.
  const contexts = new Set([projectId ? "project" : within, ...(organizationId ? ["work"] : [])]);

  return manifest!.resources.filter(({ context }) => contexts.has(context)).map(({ id }) => id);
};

beforeEach(() => {
  address.go("/org/default/ticket-fields");

  sdk.uiAccess.get
    .mockReset()
    .mockImplementation(async ({ organizationId, projectId }) => decisions(partsOf(organizationId, projectId)));

  sdk.projects.available.mockReset().mockImplementation(async () => ok([]));
  sdk.projects.availableAt.mockReset().mockImplementation(async () => ok([]));
  sdk.ticketFields.create.mockReset().mockImplementation(async () => ok([]));

  sdk.ticketFields.list.mockImplementation(async ({ organizationId, projectId }) =>
    fieldsOf(projectId ?? organizationId),
  );

  sdk.organizations.available.mockReset().mockImplementation(async () => ok([vietnam, old, standard, acme]));
});

afterEach(cleanup);

/** Somebody who only works in Organizations, so that there is no Instance to switch to. */
const withoutInstancePages = () =>
  sdk.uiAccess.get.mockImplementation(async ({ organizationId }) =>
    decisions(organizationId ? partsOf(organizationId) : []),
  );

/** Reads Ticket Fields as every work page does. */
function Work() {
  const errorText = useErrorText();
  const readOnly = useReadOnlyWork();
  const fields = useTicketFields();
  const sdk = useSDK();
  const create = async () => sdk.ticketFields.create({ key: "new", labels: { en: "New" }, dataType: "STRING" });

  return (
    <main>
      {fields.isPending && <p role="status">Loading work</p>}
      {fields.isError && <p role="alert">{errorText(fields.error)}</p>}
      {fields.data?.data.map((field) => (
        <p key={field.id}>Field of {field.labels.en}</p>
      ))}
      {!readOnly && (
        <button type="button" onClick={() => void create()}>
          Create
        </button>
      )}
    </main>
  );
}

/** Shows the pages that the User can open. */
function Menu() {
  const { items = [] } = useWorkspaceScope();

  return (
    <nav>
      {items.map(({ href, label }) => (
        <WorkLink key={href} href={href}>
          {label}
        </WorkLink>
      ))}
    </nav>
  );
}

function open(extra?: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  render(
    <IntlTestProvider>
      <QueryClientProvider client={client}>
        <SDKProvider sdk={sdk as never}>
          <HostShutdownContext value={() => {}}>
            <DialogScope>
              <OrganizationProvider>
                <WorkspaceUIAccess>
                  <OrganizationSwitcher />
                  <Menu />
                  {extra ?? (
                    <OrganizationScope>
                      <Work />
                    </OrganizationScope>
                  )}
                </WorkspaceUIAccess>
              </OrganizationProvider>
            </DialogScope>
          </HostShutdownContext>
        </SDKProvider>
      </QueryClientProvider>
    </IntlTestProvider>,
  );

  return client;
}

const switcher = (name: string) => page.getByRole("button", { name: `Organization: ${name}` });
const choices = page.getByRole("list", { name: /^Organizations( and projects)?$/ });
const work = (name: string, options?: { exact: boolean }) => page.getByText(`Field of ${name}`, options);

const listed = () =>
  choices
    .getByRole("link")
    .elements()
    .map((element) => element.textContent);

const meta = { requirement: ["WORKSPACE-UI-0010"] };

test(
  "choosing an organization opens its tickets and reads only its work",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { ...meta, testcase: ["WORKSPACE-TC-0160:z-WaPtpl"] },
  },
  async () => {
    open();
    await expect.element(work("Default")).toBeVisible();

    await userEvent.click(switcher("Default"));
    await expect.poll(listed).toEqual(["Acme", "Vietnamin Acme", "Default"]);
    await expect.element(choices.getByRole("link", { name: "Default" })).toHaveAttribute("aria-current", "true");
    await userEvent.click(choices.getByRole("link", { name: /^Vietnam/ }));

    await expect.element(work("Vietnam")).toBeVisible();
    await expect.element(work("Default", { exact: false })).not.toBeInTheDocument();
    await expect.element(switcher("Vietnam")).toBeVisible();
    await expect.element(choices).not.toBeInTheDocument();
    expect(address.current).toBe("/org/vietnam/tickets");
    expect(sdk.ticketFields.list.mock.lastCall?.[0]).toEqual({ organizationId: vietnam.id });
  },
);

test(
  "work of the previous organization never appears, also when its answer is late",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { ...meta, testcase: ["WORKSPACE-TC-0150:QlqqVI96"] },
  },
  async () => {
    const late = Promise.withResolvers<ReturnType<typeof fieldsOf>>();
    const next = Promise.withResolvers<ReturnType<typeof fieldsOf>>();
    sdk.ticketFields.list.mockImplementation(async ({ organizationId }) => (organizationId ? next : late).promise);
    open();
    await expect.element(page.getByText("Loading work")).toBeVisible();

    act(() => address.go("/org/acme/ticket-fields"));
    late.resolve(fieldsOf());
    await expect.poll(() => sdk.ticketFields.list.mock.lastCall?.[0]).toEqual({ organizationId: acme.id });
    await expect.element(page.getByText("Loading work")).toBeVisible();
    await expect.element(work("Default", { exact: false })).not.toBeInTheDocument();

    next.resolve(fieldsOf(acme.id));
    await expect.element(work("Acme")).toBeVisible();
    await expect.element(work("Default", { exact: false })).not.toBeInTheDocument();
  },
);

test(
  "a change that was sent before switching stays in its own organization",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { ...meta, testcase: ["WORKSPACE-TC-0153:TbFV-h_N"] },
  },
  async () => {
    const answer = Promise.withResolvers<unknown>();
    sdk.ticketFields.create.mockReturnValue(answer.promise);
    address.go("/org/acme/ticket-fields");
    open();
    await expect.element(work("Acme")).toBeVisible();
    await userEvent.click(page.getByRole("button", { name: "Create" }));

    act(() => address.go("/org/vietnam/ticket-fields"));
    await expect.element(work("Vietnam")).toBeVisible();
    answer.resolve(fieldsOf(acme.id));

    await expect.element(work("Acme", { exact: false })).not.toBeInTheDocument();

    expect(sdk.ticketFields.create.mock.calls).toEqual([
      [expect.objectContaining({ organizationId: acme.id }), undefined],
    ]);

    expect(address.current).toContain("/org/vietnam/");
  },
);

test(
  "a search finds archived organizations too and names their place",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { ...meta, testcase: ["WORKSPACE-TC-0160:z-WaPtpl"] },
  },
  async () => {
    open();
    await userEvent.click(switcher("Default"));
    const search = page.getByRole("searchbox", { name: "Search by name or key" });

    await userEvent.fill(search, "o");
    await expect.poll(listed).toEqual(["OldArchived"]);
    await userEvent.fill(search, "viet");
    await expect.element(choices.getByText("in Acme")).toBeVisible();
    await userEvent.fill(search, "nothing");
    await expect.element(page.getByText("No matching organizations")).toBeVisible();
  },
);

test(
  "an archived organization is read-only and stays in the list while selected",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { ...meta, testcase: ["WORKSPACE-TC-0160:z-WaPtpl"] },
  },
  async () => {
    address.go("/org/old/ticket-fields");
    open();

    await expect.element(page.getByText("This organization is archived. Its work is read-only.")).toBeVisible();
    await expect.element(work("Old")).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Create", exact: false })).not.toBeInTheDocument();
    await userEvent.click(switcher("Old"));
    await expect.element(choices.getByRole("link", { name: /^Old/ })).toHaveAttribute("aria-current", "true");
  },
);

test.each([
  ["unknown", "nobody"],
  ["malformed", "not%20a%20key"],
])(
  "an address with an %s organization shows no work",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { ...meta, testcase: ["WORKSPACE-TC-0163:zzNpa8dS"] },
  },
  async (_, key) => {
    address.go(`/org/${key}/ticket-fields`);
    open();

    await expect.element(page.getByRole("alert")).toHaveTextContent("You do not have access to this resource.");
    await expect.element(switcher("Unknown organization")).toBeVisible();
    await expect.element(work("Default", { exact: false })).not.toBeInTheDocument();
  },
);

// Late answers of an idle page would send it to sign-in after the User signed out in another tab.
test(
  "a work page checks its pages without waiting for the list of organizations",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta,
  },
  async () => {
    sdk.organizations.available.mockImplementation(async () => Promise.withResolvers<never>().promise);
    open();

    await expect.poll(() => sdk.uiAccess.get.mock.calls.map(([scope]) => scope.organizationId)).toContain(standard.id);
  },
);

test(
  "pages of the whole installation keep the last selection",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta,
  },
  async () => {
    address.go("/org/acme/ticket-fields");
    open();
    await expect.element(switcher("Acme")).toBeVisible();

    act(() => address.go("/overview"));
    await expect.element(switcher("Acme")).toBeVisible();

    act(() => address.go("/org/default/ticket-fields"));
    await expect.element(switcher("Default")).toBeVisible();
  },
);

test(
  "the menu offers the pages of the selected scope only",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: {
      testcase: ["WORKSPACE-TC-0146:lxCOimkl"],
      requirement: ["WORKSPACE-FR-0006", "WORKSPACE-UI-0002"],
    },
  },
  async () => {
    // May manage Groups of the Instance, work in the default Organization and give access in Acme.
    const shown = new Map([
      [undefined, "groups.page"],
      [standard.id, "tickets.page"],
      [acme.id, "organization-people.page"],
    ]);

    sdk.uiAccess.get.mockImplementation(async ({ organizationId }) => decisions([shown.get(organizationId) ?? ""]));

    open();
    const menu = page.getByRole("navigation");

    const pages = () =>
      menu
        .getByRole("link")
        .elements()
        .map((link) => link.textContent);

    await expect.poll(pages).toEqual(["tickets"]);
    await userEvent.click(switcher("Default"));

    await expect
      .element(page.getByRole("link", { name: "Manage organizations", exact: false }))
      .not.toBeInTheDocument();

    await userEvent.click(choices.getByRole("link", { name: "Acme" }));

    await expect.poll(pages).toEqual(["organizationPeople"]);

    await expect
      .element(menu.getByRole("link", { name: "organizationPeople" }))
      .toHaveAttribute("href", "/org/acme/members");

    await userEvent.click(switcher("Acme"));
    await userEvent.click(page.getByRole("link", { name: "Instance administration" }));

    await expect.poll(pages).toEqual(["groups"]);
    await expect.element(menu.getByRole("link", { name: "groups" })).toHaveAttribute("href", "/instance/groups");

    const instance = page.getByRole("button", { name: "Instance administration" });
    await userEvent.click(instance);

    await expect
      .element(page.getByRole("link", { name: "Instance administration" }))
      .toHaveAttribute("aria-current", "true");

    await expect.element(choices.getByRole("link", { name: "Acme" })).not.toHaveAttribute("aria-current");
  },
);

test(
  "a user without access to the default organization starts in one that they can open",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: {
      testcase: ["WORKSPACE-TC-0147:IpDrnUV2"],
      requirement: ["WORKSPACE-UI-0010", "WORKSPACE-FR-0006"],
    },
  },
  async () => {
    withoutInstancePages();
    sdk.organizations.available.mockImplementation(async () => ok([old, acme]));
    address.go("/overview");
    open();

    await expect.element(page.getByRole("link", { name: "tickets" })).toHaveAttribute("href", "/org/acme/tickets");

    await expect.element(page.getByRole("button", { name: /^Organization:/ })).not.toBeInTheDocument();
    const probed = sdk.uiAccess.get.mock.calls.map(([{ organizationId }]) => organizationId);
    expect(new Set(probed)).toEqual(new Set([undefined, acme.id]));

    act(() => address.go("/org/default/ticket-fields"));
    await expect.element(switcher("Unknown organization")).toBeVisible();
  },
);

test(
  "the switcher is hidden while there is only one organization, and appears with a second one",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { ...meta, testcase: ["WORKSPACE-TC-0148:XnGazHdn"] },
  },
  async () => {
    withoutInstancePages();
    sdk.organizations.available.mockImplementation(async () => ok([standard, old]));
    const client = open();

    await expect.element(work("Default")).toBeVisible();
    await expect.poll(() => client.isFetching()).toBe(0);
    await expect.element(page.getByRole("button", { name: /^Organization:/ })).not.toBeInTheDocument();

    sdk.organizations.available.mockImplementation(async () => ok([standard, old, acme]));
    await act(async () => refreshOrganizations(client));
    await expect.element(switcher("Default")).toBeVisible();
  },
);

test.each([
  ["an archived", "old", "Old"],
  ["an unknown", "nobody", "Unknown organization"],
])(
  "the switcher leads back from %s organization, also when it is the only choice",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { ...meta, testcase: ["WORKSPACE-TC-0149:2H_FLFXe"] },
  },
  async (_, key, name) => {
    withoutInstancePages();
    sdk.organizations.available.mockImplementation(async () => ok([standard, old]));
    address.go(`/org/${key}/ticket-fields`);
    open();

    await userEvent.click(switcher(name));
    await userEvent.click(choices.getByRole("link", { name: "Default" }));
    await expect.element(work("Default")).toBeVisible();
    await expect.element(page.getByRole("button", { name: /^Organization:/ })).not.toBeInTheDocument();
  },
);

const keyboardCase = { meta: { ...meta, testcase: ["WORKSPACE-TC-0175:SO_OMCsr"] } };

test(
  "the switcher works with the keyboard and gives the focus back",
  {
    ...keyboardCase,
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
  },
  async () => {
    open();
    await expect.element(switcher("Default")).toBeVisible();
    (switcher("Default").element() as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByRole("searchbox")).toHaveFocus();
    await userEvent.keyboard("{Escape}");

    await expect.element(choices).not.toBeInTheDocument();
    await expect.element(switcher("Default")).toHaveFocus();
    // The compact rail shows the icon alone, so the name has to be read out.
    await expect.element(switcher("Default")).toHaveAttribute("title", "Default");
  },
);

async function chooseAction(name: string, action: string) {
  await userEvent.click(page.getByRole("button", { name: `Actions for ${name}` }));
  await userEvent.click(page.getByRole("button", { name: action }));
}

test(
  "the switcher shows a change of an organization without a reload",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { ...meta, testcase: ["WORKSPACE-TC-0172:gSHCutbN"] },
  },
  async () => {
    // May change Organizations here, and has no page of the Instance to switch to.
    sdk.uiAccess.get.mockImplementation(async ({ organizationId }) =>
      decisions(partsOf(organizationId).filter((id) => organizationId ?? !id.endsWith(".page"))),
    );

    let all = [standard, acme];

    const change = (next: Partial<Organization>) => {
      all = all.map((item) => (item.id === acme.id ? { ...item, ...next } : item));

      return ok(all[1]);
    };

    sdk.organizations.available.mockImplementation(async () => ok(all));

    Object.assign(sdk.organizations, {
      list: async () => ok(all),
      history: async () => ok([]),
      rename: async ({ name }: { name: string }) => change({ name }),
      archive: async () => change({ status: "ARCHIVED" }),
    });

    onTestFinished(() => {
      for (const name of ["list", "history", "rename", "archive"] as const) {
        delete (sdk.organizations as Record<string, unknown>)[name];
      }
    });

    address.go("/settings/organizations");
    open(<OrganizationList viewer={{ id: "ada", username: "ada", name: "Ada" }} />);

    await chooseAction("Acme", "Rename");
    await userEvent.fill(page.getByRole("dialog").getByRole("textbox", { name: "Name" }), "Globex");
    await userEvent.click(page.getByRole("button", { name: "Save name" }));
    await userEvent.click(switcher("Default"));
    await expect.poll(listed).toEqual(["Default", "Globex"]);
    await userEvent.keyboard("{Escape}");
    await expect.element(choices).not.toBeInTheDocument();

    await chooseAction("Globex", "Archive");
    await userEvent.click(page.getByRole("button", { name: "Archive organization" }));

    // With one active Organization left, there is nothing to switch to.
    await expect.element(page.getByRole("button", { name: /^Organization:/ })).not.toBeInTheDocument();
  },
);

test(
  "the switcher shows a created, moved or restored organization without a reload",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { ...meta, testcase: ["WORKSPACE-TC-0190:h9vKfo7r"] },
  },
  async () => {
    let all = [standard, acme, old];

    const change = (id: string, next: Partial<Organization>) => {
      all = all.map((item) => (item.id === id ? { ...item, ...next } : item));

      return ok(all.find((item) => item.id === id));
    };

    sdk.organizations.available.mockImplementation(async () => ok(all));

    Object.assign(sdk.organizations, {
      list: async () => ok(all),
      create: async ({ name, key }: { name: string; key: string }) => {
        const created = organization(name, "44444444-4444-4444-8444-444444444444", { key });
        all = [...all, created];

        return ok(created);
      },
      move: async ({ id, parentId }: { id: string; parentId: string }) => change(id, { parentId }),
      restore: async ({ id }: { id: string }) => change(id, { status: "ACTIVE" }),
    });

    onTestFinished(() => {
      for (const name of ["list", "create", "move", "restore"] as const) {
        delete (sdk.organizations as Record<string, unknown>)[name];
      }
    });

    address.go("/settings/organizations");
    open(<OrganizationList viewer={{ id: "ada", username: "ada", name: "Ada" }} />);

    const inSwitcher = async () => {
      await userEvent.click(switcher("Default"));

      return choices.getByRole("link");
    };

    await userEvent.click(page.getByRole("button", { name: "New organization" }));
    const form = page.getByRole("dialog", { name: "New organization" });
    await userEvent.fill(form.getByRole("textbox", { name: "Name" }), "Paris");
    await userEvent.click(form.getByRole("button", { name: "Create organization" }));
    await expect.element(form).not.toBeInTheDocument();
    await inSwitcher();
    await expect.poll(listed).toEqual(expect.arrayContaining(["Paris"]));
    await userEvent.keyboard("{Escape}");

    await chooseAction("Paris", "Move");
    await userEvent.click(page.getByRole("combobox", { name: "Parent organization" }));
    await userEvent.click(page.getByRole("option", { name: "Acme" }));
    await userEvent.click(page.getByRole("button", { name: "Move organization" }));
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    await inSwitcher();
    await expect.element(choices.getByText("in Acme")).toBeVisible();
    await userEvent.keyboard("{Escape}");

    await chooseAction("Old", "Restore");
    await userEvent.click(page.getByRole("button", { name: "Restore organization" }));
    await expect.element(page.getByRole("alertdialog")).not.toBeInTheDocument();
    await inSwitcher();
    await expect.poll(listed).toEqual(expect.arrayContaining(["Old"]));
  },
);

const instanceEntry = (options?: { exact: boolean }) =>
  page.getByRole("link", { name: "Instance administration", ...options });

const instanceSwitcher = () => page.getByRole("button", { name: "Instance administration" });

const menuLabels = () =>
  page
    .getByRole("navigation")
    .getByRole("link")
    .elements()
    .map((link) => link.textContent);

/** Shown the Users and Organizations of the Instance, and the Tickets of each Organization. */
const showSomeOfBothScopes = () =>
  sdk.uiAccess.get.mockImplementation(async ({ organizationId }) =>
    decisions(organizationId ? ["tickets.page"] : ["people.page", "organizations.page"]),
  );

test(
  "Instance administration stands above the organizations and shows its own pages only",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { ...meta, testcase: ["WORKSPACE-TC-0215:CZ3asK-5"] },
  },
  async () => {
    showSomeOfBothScopes();
    open();
    await expect.poll(menuLabels).toEqual(["tickets"]);

    await userEvent.click(switcher("Default"));
    const entry = instanceEntry().element();
    const list = choices.element();
    expect(entry.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(list.contains(entry)).toBe(false);
    await userEvent.click(instanceEntry());

    await expect.element(instanceSwitcher()).toBeVisible();
    await expect.poll(menuLabels).toEqual(["people", "organizations"]);
    expect(address.current).toBe("/instance/users");
  },
);

test(
  "with one organization, Instance administration can be entered and left again",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { ...meta, testcase: ["WORKSPACE-TC-0218:21NP6pHk"] },
  },
  async () => {
    showSomeOfBothScopes();
    sdk.organizations.available.mockImplementation(async () => ok([standard]));
    open();

    await userEvent.click(switcher("Default"));
    await userEvent.click(instanceEntry());
    await userEvent.click(instanceSwitcher());
    await userEvent.click(choices.getByRole("link", { name: "Default" }));

    await expect.element(switcher("Default")).toBeVisible();
    expect(address.current).toBe("/org/default/tickets");
  },
);

test(
  "somebody who can open no organization is shown the pages of the Instance and no organization",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { ...meta, testcase: ["WORKSPACE-TC-0219:AgLg4GEI"] },
  },
  async () => {
    showSomeOfBothScopes();
    sdk.organizations.available.mockImplementation(async () => ok([]));
    address.go("/overview");
    open(<span />);

    await expect.poll(menuLabels).toEqual(["people", "organizations"]);
    await expect.element(page.getByRole("button", { name: /^Organization:/ })).not.toBeInTheDocument();
  },
);

test(
  "Manage organizations opens the Organizations page of the Instance, and only for those who are shown it",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { ...meta, testcase: ["WORKSPACE-TC-0230:8wNW5i1A"] },
  },
  async () => {
    showSomeOfBothScopes();
    open();
    await userEvent.click(switcher("Default"));
    await userEvent.click(page.getByRole("link", { name: "Manage organizations" }));
    expect(address.current).toBe("/instance/organizations");
    await expect.element(instanceSwitcher()).toBeVisible();

    cleanup();
    withoutInstancePages();
    sdk.organizations.available.mockImplementation(async () => ok([standard, acme]));
    address.go("/org/default/tickets");
    open(<span />);
    await userEvent.click(switcher("Default"));

    await expect.element(choices.getByRole("link", { name: "Acme" })).toBeVisible();

    await expect
      .element(page.getByRole("link", { name: "Manage organizations", exact: false }))
      .not.toBeInTheDocument();
  },
);

const unreadableList = { meta: { ...meta, testcase: ["WORKSPACE-TC-0238:KfcPZ6Yh"] } };

test(
  "the Instance stays in reach while the list of Organizations cannot be read",
  {
    ...unreadableList,
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
  },
  async () => {
    showSomeOfBothScopes();

    sdk.organizations.available.mockImplementation(async () => {
      throw new Error("unavailable");
    });

    address.go("/org/acme/tickets");
    open(<span />);

    await userEvent.click(switcher("Unknown organization"));
    await userEvent.click(instanceEntry());

    await expect.poll(menuLabels).toEqual(["people", "organizations"]);
  },
);

test(
  "an address of the Instance offers no way in to somebody without a page of it",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta,
  },
  async () => {
    withoutInstancePages();
    address.go("/instance/users");
    open(<span />);

    await expect.element(switcher("Default")).toBeVisible();
    await userEvent.click(switcher("Default"));
    await expect.element(instanceEntry({ exact: false })).not.toBeInTheDocument();
  },
);

/** Reads the members of the Project of the page. */
function Members() {
  const sdk = useSDK();

  useEffect(() => {
    void sdk.projectMembers.list({ page: 1, pageSize: 20 } as never);
  }, [sdk]);

  return <p>Members of the project</p>;
}

const projectPages = (
  <ProjectScope>
    <Members />
  </ProjectScope>
);

test(
  "a project is listed below its organization and opens its tickets, which every request names",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { requirement: ["WORKSPACE-UI-0010", "WORKSPACE-FR-0001"] },
  },
  async () => {
    sdk.projects.available.mockImplementation(async () => ok([website]));
    address.go("/org/acme/ticket-fields");
    open();
    await expect.element(work("Acme")).toBeVisible();

    await userEvent.click(switcher("Acme"));
    await expect.poll(listed).toEqual(["Acme", "Websitein Acme", "Vietnamin Acme", "Default"]);
    await userEvent.click(choices.getByRole("link", { name: /^Website/ }));

    expect(address.current).toBe("/org/acme/project/website/tickets");
  },
);

test(
  "somebody with access in a project only sees the organization's name and starts in the project",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { requirement: ["WORKSPACE-UI-0010", "WORKSPACE-FR-0001"] },
  },
  async () => {
    withoutInstancePages();
    sdk.organizations.available.mockImplementation(async () => ok([]));
    sdk.projects.available.mockImplementation(async () => ok([website]));
    address.go("/org/acme/project/website/members");
    open(projectPages);

    await expect.element(page.getByText("Members of the project")).toBeVisible();

    await expect
      .poll(() => sdk.projectMembers.list.mock.lastCall?.[0])
      .toMatchObject({ accessScope: { organizationId: acme.id, projectId: website.id } });

    expect(sdk.uiAccess.get.mock.lastCall?.[0]).toEqual({ organizationId: acme.id, projectId: website.id });
    // There is nothing else to switch to.
    await expect.element(page.getByRole("button", { name: "Project: Website" })).not.toBeInTheDocument();
  },
);

test(
  "the address of a shared project also opens below an organization that the list does not name",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { requirement: ["WORKSPACE-UI-0012", "WORKSPACE-FR-0001"] },
  },
  async () => {
    withoutInstancePages();
    sdk.organizations.available.mockImplementation(async () => ok([]));
    sdk.projects.available.mockImplementation(async () => ok([website]));
    const elsewhere = { id: vietnam.id, key: vietnam.key, name: vietnam.name };
    sdk.projects.availableAt.mockImplementation(async () => ok([{ ...website, organization: elsewhere }]));
    address.go(`/org/${vietnam.key.toLowerCase()}/project/website/members`);
    open(projectPages);

    await expect.element(page.getByText("Members of the project")).toBeVisible();

    await expect
      .poll(() => sdk.projectMembers.list.mock.lastCall?.[0])
      .toMatchObject({ accessScope: { organizationId: vietnam.id, projectId: website.id } });

    expect(sdk.projects.availableAt.mock.lastCall?.[0]).toEqual({
      organizationKey: vietnam.key.toLowerCase(),
      projectKey: "website",
    });
  },
);

/** The entries of the Website project that the open switcher marks as the current one. */
const markedWebsite = () =>
  choices
    .getByRole("link", { name: /^Website/ })
    .elements()
    .filter((link) => link.getAttribute("aria-current") === "true");

test.each(["ACTIVE", "ARCHIVED"] as const)(
  "the switcher marks a %s shared project once at an address that it does not list",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { requirement: ["WORKSPACE-UI-0012"] },
  },
  async (status) => {
    const listed = { ...website, status };
    const inDefault = { ...listed, organization: { id: standard.id, key: "default", name: "Default" } };
    const elsewhere = { ...listed, organization: { id: vietnam.id, key: vietnam.key, name: vietnam.name } };

    withoutInstancePages();
    sdk.organizations.available.mockImplementation(async () => ok([standard, acme]));
    sdk.projects.available.mockImplementation(async () => ok([listed, inDefault]));
    sdk.projects.availableAt.mockImplementation(async () => ok([elsewhere]));
    address.go(`/org/${vietnam.key.toLowerCase()}/project/website/members`);
    open(projectPages);

    await userEvent.click(page.getByRole("button", { name: "Project: Website" }));

    await expect.poll(markedWebsite).toHaveLength(1);
  },
);

test(
  "an active project below an archived organization is not shown as read-only",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { requirement: ["WORKSPACE-BR-0005"] },
  },
  async () => {
    withoutInstancePages();
    sdk.organizations.available.mockImplementation(async () => ok([old]));

    sdk.projects.available.mockImplementation(async () =>
      ok([{ ...website, organization: { id: old.id, key: "old", name: "Old" } }]),
    );

    address.go("/org/old/project/website/members");

    open(projectPages);

    await expect.element(page.getByText("Members of the project")).toBeVisible();
    await expect.element(page.getByText("This organization is archived.")).not.toBeInTheDocument();
  },
);

const projectMeta = { requirement: ["WORKSPACE-UI-0010"] };

test(
  "a project of an archived organization still offers the way back to it",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: projectMeta,
  },
  async () => {
    withoutInstancePages();
    sdk.organizations.available.mockImplementation(async () => ok([old]));

    sdk.projects.available.mockImplementation(async () =>
      ok([{ ...website, status: "ARCHIVED", organization: { id: old.id, key: "old", name: "Old" } }]),
    );

    address.go("/org/old/project/website/members");
    open(projectPages);

    await userEvent.click(page.getByRole("button", { name: "Project: Website" }));
    await expect.element(choices.getByRole("link", { name: /^Old/ })).toBeVisible();
  },
);

test(
  "somebody without an organization starts in an active project",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: projectMeta,
  },
  async () => {
    const projects = [
      { ...website, id: "66666666-6666-4666-8666-666666666666", key: "alpha", name: "Alpha", status: "ARCHIVED" },
      website,
      { ...website, id: "77777777-7777-4777-8777-777777777777", key: "zulu", name: "Zulu" },
    ];

    withoutInstancePages();
    sdk.organizations.available.mockImplementation(async () => ok([]));
    sdk.projects.available.mockImplementation(async () => ok(projects));
    address.go("/overview");
    open(<span />);

    await expect.element(page.getByRole("button", { name: "Project: Website" })).toBeVisible();
  },
);

test(
  "an organization whose key is project has its own navigation and name",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { requirement: ["WORKSPACE-UI-0010", "WORKSPACE-FR-0001"], testcase: ["WORKSPACE-TC-0283:Gqg7Zaws"] },
  },
  async () => {
    const own = organization("Project", "55555555-5555-4555-8555-555555555555");
    sdk.organizations.available.mockImplementation(async () => ok([standard, own]));
    address.go("/org/project/tickets");
    open();

    await expect.element(switcher("Project")).toBeVisible();

    for (const name of ["tickets", "organizationPeople", "ticketTypes"]) {
      await expect.element(page.getByRole("link", { name })).toBeVisible();
    }

    await expect.element(page.getByRole("link", { name: "tickets" })).toHaveAttribute("href", "/org/project/tickets");
  },
);

/** A page of work of the Project or Organization of the address, in the scopes that its layouts give it. */
function Scoped({ children }: { children: ReactNode }) {
  const inProject = useAddress().includes("/project/");

  return <OrganizationScope>{inProject ? <ProjectScope>{children}</ProjectScope> : children}</OrganizationScope>;
}

const scopedWork = (
  <Scoped>
    <Work />
  </Scoped>
);

/** The form that registers a Field, which asks before its values are lost. */
const newFieldForm = (
  <UnsavedChangesProvider>
    <Scoped>
      <TicketFieldCreateForm onCancel={() => {}} />
    </Scoped>
  </UnsavedChangesProvider>
);

const fieldKey = () => page.getByRole("textbox", { name: "Key" });
const fieldLabel = () => page.getByRole("textbox", { name: /^Field label/ });

/** The answer to registering a Field. */
const registered = { ok: true, value: { id: "f1" } };

async function enterField() {
  await userEvent.fill(fieldKey(), "severity");
  await userEvent.click(page.getByRole("combobox", { name: "Data type" }));
  await userEvent.click(page.getByRole("option", { name: "STRING" }));
  await userEvent.fill(fieldLabel(), "Severity");
}

const saveField = () => userEvent.click(page.getByRole("button", { name: "Create ticket field" }));

const workMeta = { requirement: ["WORKSPACE-FR-0001"] };
const inProject = (project: AvailableProject) => ({ organizationId: acme.id, projectId: project.id });

test(
  "switching between an organization and its projects never shows the work of the previous one",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { ...workMeta, testcase: ["WORKSPACE-TC-0273:aO820acF"] },
  },
  async () => {
    const late = Promise.withResolvers<ReturnType<typeof fieldsOf>>();
    sdk.projects.available.mockImplementation(async () => ok([website, mobile]));

    sdk.ticketFields.list.mockImplementation(async ({ organizationId, projectId }) =>
      projectId === website.id ? late.promise : fieldsOf(projectId ?? organizationId),
    );

    address.go("/org/acme/project/website/ticket-fields");
    open(scopedWork);
    await expect.element(page.getByText("Loading work")).toBeVisible();

    act(() => address.go("/org/acme/project/mobile/ticket-fields"));
    await expect.element(work("Mobile")).toBeVisible();
    late.resolve(fieldsOf(website.id));
    await expect.element(work("Website", { exact: false })).not.toBeInTheDocument();

    expect(sdk.ticketFields.list.mock.lastCall?.[0]).toEqual(inProject(mobile));

    act(() => address.go("/org/acme/ticket-fields"));
    await expect.element(work("Acme")).toBeVisible();
    await expect.element(work("Mobile", { exact: false })).not.toBeInTheDocument();
    act(() => address.go("/org/acme/project/mobile/ticket-fields"));
    await expect.element(work("Mobile")).toBeVisible();
    await expect.element(work("Acme", { exact: false })).not.toBeInTheDocument();
  },
);

test(
  "every request of the work of a project names it and its organization",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: workMeta,
  },
  async () => {
    sdk.projects.available.mockImplementation(async () => ok([website]));
    address.go("/org/acme/project/website/ticket-fields");
    open(scopedWork);
    await expect.element(work("Website")).toBeVisible();

    await userEvent.click(page.getByRole("button", { name: "Create" }));

    expect(sdk.ticketFields.list.mock.calls).toEqual([[inProject(website), expect.anything()]]);
    expect(sdk.ticketFields.create.mock.lastCall?.[0]).toMatchObject(inProject(website));
    expect(sdk.uiAccess.get.mock.lastCall?.[0]).toEqual(inProject(website));

    // The navigation of a project stays in it.
    await expect
      .element(page.getByRole("link", { name: "tickets" }))
      .toHaveAttribute("href", "/org/acme/project/website/tickets");

    await expect
      .element(page.getByRole("link", { name: "ticketTypes" }))
      .toHaveAttribute("href", "/org/acme/project/website/ticket-types");
  },
);

test(
  "a new Field of a project opens in that project",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: workMeta,
  },
  async () => {
    sdk.ticketFields.create.mockImplementation(async () => registered);
    sdk.projects.available.mockImplementation(async () => ok([website]));
    address.go("/org/acme/project/website/ticket-fields");
    open(newFieldForm);
    await enterField();
    await saveField();

    await expect.poll(() => address.current).toBe("/org/acme/project/website/ticket-fields/f1");
  },
);

const leaving = { meta: { ...workMeta, testcase: ["WORKSPACE-TC-0274:_-B5dJlb"] } };

test(
  "a change that was sent in a project stays there after leaving it",
  {
    ...leaving,
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
  },
  async () => {
    const answer = Promise.withResolvers<unknown>();
    sdk.ticketFields.create.mockReturnValue(answer.promise);
    sdk.projects.available.mockImplementation(async () => ok([website]));
    address.go("/org/acme/project/website/ticket-fields");
    open(newFieldForm);
    await enterField();
    await saveField();
    await expect.poll(() => sdk.ticketFields.create.mock.calls.length).toBe(1);

    act(() => address.go("/org/acme/ticket-fields"));
    await expect.element(switcher("Acme")).toBeVisible();

    await act(async () => {
      answer.resolve(registered);
      await answer.promise;
    });

    await expect.element(fieldKey()).toHaveValue("");
    expect(sdk.ticketFields.create.mock.calls).toEqual([[expect.objectContaining(inProject(website)), undefined]]);
    expect(address.current).toBe("/org/acme/ticket-fields");
  },
);

const unsavedMeta = { ...workMeta, requirement: ["WORKSPACE-UI-0007"], testcase: ["WORKSPACE-TC-0279:7CUi9_vx"] };

test.each(["Acme", "Mobile"])(
  "leaving a project with unsaved changes for %s asks first, and Keep editing keeps them",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: unsavedMeta,
  },
  async (choice) => {
    sdk.projects.available.mockImplementation(async () => ok([website, mobile]));
    address.go("/org/acme/project/website/ticket-fields");
    open(newFieldForm);
    await enterField();

    await userEvent.click(page.getByRole("button", { name: "Project: Website" }));
    await userEvent.click(choices.getByRole("link", { name: new RegExp("^" + choice) }));
    const asked = page.getByRole("alertdialog", { name: "Leave without saving?" });
    await userEvent.click(asked.getByRole("button", { name: "Keep editing" }));

    await expect.element(asked).not.toBeInTheDocument();
    expect(address.current).toBe("/org/acme/project/website/ticket-fields");
    await expect.element(fieldKey()).toHaveValue("severity");
    await expect.element(fieldLabel()).toHaveValue("Severity");
  },
);

test.each([
  ["an unknown project", "/org/acme/project/nobody/ticket-fields"],
  ["a project without access", "/org/acme/project/mobile/ticket-fields"],
  ["a project of another organization", "/org/vietnam/project/website/ticket-fields"],
])(
  "the address of %s shows no work",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { ...workMeta, testcase: ["WORKSPACE-TC-0278:4WrunBQq"] },
  },
  async (_case, at) => {
    sdk.projects.available.mockImplementation(async () => ok([website]));
    address.go(at);
    open(scopedWork);

    await expect.element(page.getByRole("alert")).toHaveTextContent("You do not have access to this resource.");
    await expect.element(page.getByText(/^Field of /)).not.toBeInTheDocument();
  },
);

test(
  "a form that was open when its project was archived keeps its values and says why the save is refused",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { requirement: ["WORKSPACE-FR-0002"], testcase: ["WORKSPACE-TC-0280:bMRD3BlO"] },
  },
  async () => {
    let status: AvailableProject["status"] = "ACTIVE";
    sdk.projects.available.mockImplementation(async () => ok([{ ...website, status }]));

    sdk.ticketFields.create.mockImplementation(async () => {
      status = "ARCHIVED";

      return { ok: false, status: 409 };
    });

    address.go("/org/acme/project/website/ticket-fields");
    open(newFieldForm);
    await enterField();
    await saveField();

    await expect.element(page.getByText("This project is archived. It is read-only.")).toBeVisible();
    await expect.element(page.getByText("Unable to create ticket field")).toBeVisible();
    await expect.element(fieldKey()).toHaveValue("severity");
    await expect.element(fieldLabel()).toHaveValue("Severity");
    await expect.element(page.getByRole("button", { name: "Create ticket field" })).toBeDisabled();
  },
);

test(
  "the work of an archived project is read-only",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { requirement: ["WORKSPACE-FR-0002"] },
  },
  async () => {
    sdk.projects.available.mockImplementation(async () => ok([{ ...website, status: "ARCHIVED" }]));
    address.go("/org/acme/project/website/ticket-fields");
    open(scopedWork);

    await expect.element(work("Website")).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Create", exact: false })).not.toBeInTheDocument();
  },
);

test(
  "project settings names the project and offers its types and fields, and an unknown project shows none",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { requirement: ["WORKSPACE-UI-0005"], testcase: ["WORKSPACE-TC-0292:0rLH7zs8"] },
  },
  async () => {
    sdk.projects.available.mockImplementation(async () => ok([website]));
    address.go("/org/acme/project/website/settings");

    open(
      <main>
        <WorkspaceSettings />
      </main>,
    );

    const settings = page.getByRole("main");

    const offered = () =>
      settings
        .getByRole("link")
        .elements()
        .map((link) => link.getAttribute("href"));

    await expect.element(settings.getByText("Configure Website.")).toBeVisible();

    await expect
      .poll(offered)
      .toEqual(["/org/acme/project/website/ticket-types", "/org/acme/project/website/ticket-fields"]);

    act(() => address.go("/org/acme/project/nobody/settings"));
    await expect.element(settings.getByRole("alert")).toHaveTextContent("You do not have access to this page.");
    expect(offered()).toEqual([]);
  },
);
