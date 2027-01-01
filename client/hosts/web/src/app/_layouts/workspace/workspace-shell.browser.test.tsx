import { focusManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Organization } from "@taskmigo/protocol";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { cleanup, render } from "@testing-library/react";
import type { ComponentProps, ReactNode } from "react";
import { afterEach, beforeEach, expect, test, vi, onTestFinished } from "vitest";
import { page, userEvent } from "vitest/browser";
import en from "../../../../messages/en.json";
import ja from "../../../../messages/ja.json";
import vi_ from "../../../../messages/vi.json";
import { HostShutdownContext } from "#/internal/runtime/connection/connection-context.ts";
import { WorkspaceSettings } from "#/app/(authenticated)/(workspace)/settings/WorkspaceSettings.tsx";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { WorkspaceOverview } from "#/app/(authenticated)/(workspace)/overview/WorkspaceOverview.tsx";
import { UI_MANIFEST_VERSION } from "#/internal/shared/ui-access/ui-resources.generated.ts";
import { destinations } from "./navigation.ts";
import { useDestinations } from "./use-destinations.ts";
import { WorkspaceShell } from "./WorkspaceShell.tsx";
import { Browsers, Features } from "../../../../../../test/tags";

const languages = { en, ja, vi: vi_ };

const address = vi.hoisted(() => ({ pathname: "/org/default/tickets" }));

// Navigation styles every link each time it renders.
const linkStyled = vi.hoisted(() => {
  // next/link reads build-time variables that only the Next.js compiler replaces.
  Object.assign(globalThis, { process: { env: {} } });

  return vi.fn();
});

vi.mock("@taskmigo/ui/Button", async (importOriginal) => {
  const original = await importOriginal<typeof import("@taskmigo/ui/Button")>();

  return {
    ...original,
    linkButtonVariants: (...input: Parameters<typeof original.linkButtonVariants>) => {
      linkStyled();

      return original.linkButtonVariants(...input);
    },
  };
});

vi.mock("next/navigation", () => ({
  usePathname: () => address.pathname,
  useSearchParams: () => new URLSearchParams(),
}));

const sdk = vi.hoisted(() => ({
  uiAccess: { get: vi.fn<(input: { organizationId?: string }) => Promise<unknown>>() },
  accountSettings: {
    get: vi.fn(async () => ({
      ok: true,
      value: { success: true, data: { language: "provider", themeColor: "indigo" } },
    })),
  },
  organizations: {
    available: vi.fn(async () => ({ ok: true, value: { success: true, data: [] as Organization[] } })),
  },
  projects: {
    available: vi.fn(async () => ({ ok: true, value: { success: true, data: [] } })),
    availableAt: vi.fn(async () => ({ ok: true, value: { success: true, data: [] } })),
  },
}));

// The notice has its own tests; here it would only add requests.
vi.mock("#/features/account/time-zone/TimeZoneNotice.tsx", () => ({ TimeZoneNotice: () => false }));

vi.mock("#/internal/runtime/connection/SdkConnectionProvider.tsx", () => ({
  useConnection: () => ({ status: "ready", sdk }),
  SdkReady: ({ children }: ComponentProps<"div">) => children,
}));

const decisions = (allowed: string[]) => ({
  ok: true,
  value: { success: true, data: { manifestVersion: UI_MANIFEST_VERSION, allowed }, meta: {} },
});

/** Every page of the access scope that is asked about: an Organization, or the Instance. */
const pagesOf = (organizationId: string | undefined) =>
  (organizationId ? destinations.organization : destinations.instance).map(({ resource }) => resource.id as string);

/** Two Organizations, so that there is a choice to make. */
const twoOrganizations: Organization[] = [
  { id: "00000000-0000-5000-8000-000000000001", key: "Default", name: "Default", status: "ACTIVE" },
  { id: "11111111-1111-4111-8111-111111111111", key: "Acme", name: "Acme", status: "ACTIVE" },
];

const offerOrganizations = () =>
  sdk.organizations.available.mockResolvedValue({ ok: true, value: { success: true, data: twoOrganizations } });

/** The sidebar is hidden without the responsive styles of the host, so read its parts from the document. */
const sidebarLinks = () => [...document.querySelectorAll("aside nav a")].map((link) => link.getAttribute("aria-label"));

const mainLinks = () => [...document.querySelectorAll("main a")].map((link) => link.getAttribute("href") ?? "");

const organizationChoice = () => document.querySelector<HTMLButtonElement>('button[aria-label^="Organization:"]');

beforeEach(() => {
  address.pathname = "/org/default/tickets";
  sdk.organizations.available.mockResolvedValue({ ok: true, value: { success: true, data: [] } });
  sdk.uiAccess.get.mockImplementation(async ({ organizationId }) => decisions(pagesOf(organizationId)));
});

afterEach(cleanup);

const contentRendered = vi.fn();

function Content() {
  contentRendered();
  const { items } = useDestinations();

  return <p>{items ? "Access loaded" : "Loading access"}</p>;
}

function renderShell(content: ReactNode = <Content />) {
  render(
    <IntlTestProvider>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <HostShutdownContext value={() => {}}>
          <SDKProvider sdk={sdk as never}>
            <DialogScope>
              <WorkspaceShell name="Ada Lovelace" languagePreference="provider">
                {content}
              </WorkspaceShell>
            </DialogScope>
          </SDKProvider>
        </HostShutdownContext>
      </QueryClientProvider>
    </IntlTestProvider>,
  );
}

test(
  "collapsing the sidebar does not re-render navigation or access consumers",
  {
    tags: [Features.Access, Features.General, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
  },
  async () => {
    renderShell();
    await expect.element(page.getByText("Access loaded")).toBeVisible();
    linkStyled.mockClear();
    contentRendered.mockClear();

    // The test stylesheet lacks the host's responsive utilities, so activate the control without a pointer.
    document.querySelector<HTMLButtonElement>('button[aria-label="Toggle sidebar"]')?.click();

    await expect.poll(() => document.querySelector("aside")?.dataset["compact"]).toBe("true");
    expect(linkStyled).not.toHaveBeenCalled();
    expect(contentRendered).not.toHaveBeenCalled();
  },
);

test(
  "retrying after a failed discovery asks again and clears the failure",
  {
    tags: [Features.Access, Features.General, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
    meta: { testcase: ["WORKSPACE-TC-0046:iP93bSOB"] },
  },
  async () => {
    sdk.uiAccess.get.mockResolvedValueOnce({ ok: false, status: 500 });
    renderShell();
    await expect.element(page.getByRole("alert")).toBeVisible();

    [...document.querySelectorAll("button")].find((button) => button.textContent === "Try again")?.click();

    await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
  },
);

test(
  "somebody without an organization can try again when their projects cannot be read",
  {
    tags: [Features.Access, Features.General, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
  },
  async () => {
    address.pathname = "/overview";
    sdk.projects.available.mockResolvedValueOnce({ ok: false, status: 500 } as never);
    renderShell(<WorkspaceOverview />);
    await expect.element(page.getByRole("alert")).toBeVisible();

    await userEvent.click(page.getByRole("button", { name: "Try again" }));

    await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
  },
);

test(
  "a user who may not manage organizations sees no Organizations in Settings, and no failure",
  {
    tags: [Features.Access, Features.General, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
    meta: { testcase: ["WORKSPACE-TC-0146:lxCOimkl"], requirement: ["WORKSPACE-FR-0006"] },
  },
  async () => {
    sdk.uiAccess.get.mockImplementation(async ({ organizationId }) =>
      decisions(pagesOf(organizationId).filter((id) => id !== "organizations.page")),
    );

    address.pathname = "/instance/settings";
    renderShell(<WorkspaceSettings />);

    await expect.element(page.getByRole("link", { name: /^Configuration/ })).toBeVisible();
    expect(mainLinks().filter((href) => !href.startsWith("/instance/"))).toEqual([]);
    await expect.element(page.getByRole("link", { name: /^Organizations/ })).not.toBeInTheDocument();
    await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
    expect(document.querySelector('button[aria-label^="Organization:"]')).toBeNull();
  },
);

test(
  "with everything hidden, the overview, the account, the Organization choice and signing out stay",
  {
    tags: [Features.Access, Features.General, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
    meta: {
      requirement: ["AUTHORIZATION-BR-0039"],
      testcase: ["ACCESS-TC-0207:U-6CUX0c"],
    },
  },
  async () => {
    offerOrganizations();
    sdk.uiAccess.get.mockImplementation(async () => decisions([]));
    renderShell(<WorkspaceOverview />);

    await expect.element(page.getByText("No workspace resources are available to your account.")).toBeVisible();
    expect(sidebarLinks()).toEqual(["Overview"]);
    await expect.poll(organizationChoice).not.toBeNull();
    organizationChoice()?.click();
    await expect.element(page.getByRole("dialog").getByText("Acme")).toBeVisible();
    await userEvent.keyboard("{Escape}");

    const menu = page.getByRole("banner").getByRole("button", { name: "Account menu" });
    await userEvent.click(menu);
    await expect.element(page.getByRole("button", { name: "Sign out" })).toBeVisible();
    await userEvent.click(page.getByRole("button", { name: "My account" }));
    const language = page.getByRole("dialog", { name: "Account" }).getByRole("combobox", { name: "Language" });
    await userEvent.click(language);
    await expect.element(page.getByRole("option", { name: "Tiếng Việt" })).toBeVisible();
  },
);

test(
  "Overview offers the pages of the Instance to somebody whose Organization shows them none",
  {
    tags: [Features.Access, Features.General, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
    meta: { requirement: ["WORKSPACE-UI-0003"], testcase: ["WORKSPACE-TC-0239:uGZwkw3M"] },
  },
  async () => {
    offerOrganizations();

    sdk.uiAccess.get.mockImplementation(async ({ organizationId }) =>
      decisions(organizationId ? [] : ["organizations.page"]),
    );

    address.pathname = "/overview";
    renderShell(<WorkspaceOverview />);

    await expect
      .element(page.getByRole("main").getByRole("link", { name: "Organizations" }))
      .toHaveAttribute("href", "/instance/organizations");

    await expect
      .element(page.getByText("No workspace resources are available to your account.", { exact: false }))
      .not.toBeInTheDocument();
  },
);

test(
  "every page that Overview offers has a title and a description in words in each language",
  {
    tags: [Features.Access, Features.General, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
    meta: { requirement: ["WORKSPACE-UI-0003"], testcase: ["WORKSPACE-TC-0240:bCdBK8MV"] },
  },
  async () => {
    offerOrganizations();

    sdk.uiAccess.get.mockImplementation(async ({ organizationId }) =>
      decisions(organizationId ? [] : pagesOf(organizationId)),
    );

    address.pathname = "/overview";
    renderShell(<WorkspaceOverview />);

    await expect
      .element(page.getByRole("main").getByRole("link", { name: "Users" }))
      .toHaveAttribute("href", "/instance/users");

    await expect.element(page.getByRole("main").getByRole("link", { name: "Global groups" })).toBeVisible();
    expect(document.querySelector("main")!.textContent).not.toContain("settings.descriptions");
    expect(document.querySelector("main")!.textContent).not.toContain("shell.nav");
    const labels = [...destinations.instance, ...destinations.organization].map(({ label }) => label);
    for (const messages of Object.values(languages)) {
      expect(labels.filter((label) => !(label in messages.settings.descriptions))).toEqual([]);
      expect(labels.filter((label) => !(label in messages.shell.nav))).toEqual([]);
    }
  },
);

test(
  "a group of settings with no page to show leaves no heading",
  {
    tags: [Features.Access, Features.General, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
    meta: {
      requirement: ["AUTHORIZATION-UI-0007", "WORKSPACE-UI-0002"],
      testcase: ["ACCESS-TC-0205:u-QstR4s", "WORKSPACE-TC-0047:VlxH1S-p"],
    },
  },
  async () => {
    sdk.uiAccess.get.mockImplementation(async ({ organizationId }) =>
      decisions(pagesOf(organizationId).filter((id) => id === "configuration.page")),
    );

    address.pathname = "/instance/settings";
    renderShell(<WorkspaceSettings />);

    await expect.element(page.getByRole("link", { name: /^Configuration/ })).toBeVisible();
    expect(document.querySelectorAll("main h2")).toHaveLength(1);

    expect([...document.querySelectorAll("main a")].map((link) => link.getAttribute("href"))).toEqual([
      "/instance/configuration",
    ]);

    expect(sidebarLinks()).toEqual(["Overview", "System settings"]);
  },
);

test(
  "the overview offers only the pages that are shown",
  {
    tags: [Features.Access, Features.General, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
    meta: {
      requirement: ["AUTHORIZATION-BR-0039", "WORKSPACE-UI-0002"],
      testcase: ["ACCESS-TC-0207:U-6CUX0c", "WORKSPACE-TC-0047:VlxH1S-p"],
    },
  },
  async () => {
    sdk.uiAccess.get.mockImplementation(async ({ organizationId }) =>
      decisions(pagesOf(organizationId).filter((id) => id === "groups.page")),
    );

    address.pathname = "/overview";
    renderShell(<WorkspaceOverview />);

    await expect.element(page.getByRole("link", { name: "Explore team" })).toHaveAttribute("href", "/instance/groups");

    expect([...document.querySelectorAll("main a")].map((link) => link.getAttribute("href"))).toEqual([
      "/instance/groups",
    ]);

    expect(sidebarLinks()).toEqual(["Overview", "Global groups"]);
  },
);

test(
  "with the decisions unreadable, the account, the Organization choice and signing out stay until they are read",
  {
    tags: [Features.Access, Features.General, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
    meta: {
      requirement: ["AUTHORIZATION-BR-0039", "AUTHORIZATION-UI-0007"],
      testcase: ["ACCESS-TC-0200:EGrj1MkU"],
    },
  },
  async () => {
    offerOrganizations();
    sdk.uiAccess.get.mockResolvedValue({ ok: false, status: 500 });
    renderShell(<WorkspaceOverview />);

    await expect.element(page.getByRole("alert")).toBeVisible();
    await expect.element(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(document.querySelectorAll("main a")).toHaveLength(0);
    expect(sidebarLinks()).toEqual(["Overview"]);
    await expect.poll(organizationChoice).not.toBeNull();

    const menu = page.getByRole("banner").getByRole("button", { name: "Account menu" });
    await userEvent.click(menu);
    await expect.element(page.getByRole("button", { name: "Sign out" })).toBeVisible();
    await userEvent.click(page.getByRole("button", { name: "My account" }));
    await expect.element(page.getByRole("dialog", { name: "Account" })).toBeVisible();
    await userEvent.keyboard("{Escape}");

    sdk.uiAccess.get.mockImplementation(async ({ organizationId }) => decisions(pagesOf(organizationId)));
    await userEvent.click(page.getByRole("button", { name: "Try again" }));

    await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
    await expect.poll(() => document.querySelectorAll("main a").length).toBeGreaterThan(0);
  },
);

test(
  "My account opens over the page and gives focus back to the account menu",
  {
    tags: [Features.Access, Features.General, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
    meta: { requirement: ["WORKSPACE-UI-0004"], testcase: ["WORKSPACE-TC-0049:sAP9ypM8"] },
  },
  async () => {
    renderShell();
    // Without the host's responsive utilities only the menu in the top bar is visible.
    const menu = page.getByRole("banner").getByRole("button", { name: "Account menu" });
    await userEvent.click(menu);
    await userEvent.click(page.getByRole("button", { name: "My account" }));

    const account = page.getByRole("dialog", { name: "Account" });
    await expect.element(account).toHaveAccessibleDescription("Signed in as Ada Lovelace");

    await expect
      .element(account.getByRole("combobox", { name: "Language" }))
      .toMatchTextContent("Follow sign-in provider");

    await expect.element(page.getByRole("button", { name: "My account", exact: false })).not.toBeInTheDocument();

    await userEvent.keyboard("{Escape}");

    await expect.element(account).not.toBeInTheDocument();
    await expect.element(menu).toHaveFocus();
  },
);

test(
  "Escape closes the navigation drawer and gives focus back to its button",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.People,
      Features.Tickets,
      Browsers.Touch,
    ],
    meta: { requirement: ["WORKSPACE-UI-0002"] },
  },
  async () => {
    const { innerWidth, innerHeight } = globalThis;
    await page.viewport(390, 844);

    try {
      renderShell();
      const navigation = page.getByRole("button", { name: "Open navigation" });
      const drawer = page.getByRole("dialog", { name: "Taskmigo" });
      await userEvent.click(navigation);
      await expect.element(drawer).toBeVisible();

      await userEvent.keyboard("{Escape}");

      await expect.element(drawer).not.toBeInTheDocument();
      await expect.element(navigation).toHaveFocus();
    } finally {
      await page.viewport(innerWidth, innerHeight);
    }
  },
);

test(
  "My account in the navigation drawer replaces the drawer",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.People,
      Features.Tickets,
      Browsers.Touch,
    ],
    meta: { requirement: ["WORKSPACE-UI-0004"], testcase: ["WORKSPACE-TC-0366:C3Cu0rqi"] },
  },
  async () => {
    const { innerWidth, innerHeight } = globalThis;
    await page.viewport(390, 844);

    try {
      renderShell();
      const navigation = page.getByRole("button", { name: "Open navigation" });
      const drawer = page.getByRole("dialog", { name: "Taskmigo" });
      await userEvent.click(navigation);
      await userEvent.click(drawer.getByRole("button", { name: "Account menu" }));
      await userEvent.click(page.getByRole("button", { name: "My account" }));

      const account = page.getByRole("dialog", { name: "Account" });
      await expect.element(account).toBeVisible();
      await expect.element(drawer).not.toBeInTheDocument();
      await userEvent.click(account.getByRole("button", { name: "Close" }));

      await expect.element(account).not.toBeInTheDocument();
      await expect.element(navigation).toHaveFocus();
    } finally {
      await page.viewport(innerWidth, innerHeight);
    }
  },
);

test(
  "[#637] rapid header clicks before a snapshot return to the previous appearance",
  {
    tags: [Features.Access, Features.General, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
    meta: { requirement: ["WORKSPACE-UI-0002"] },
  },
  async () => {
    const previous = localStorage.getItem("taskmigo-appearance");
    const root = document.documentElement;
    const original = Object.getOwnPropertyDescriptor(document, "startViewTransition");
    const callbacks: (() => void)[] = [];
    const finishes: (() => void)[] = [];

    try {
      localStorage.setItem("taskmigo-appearance", "light");

      Object.defineProperty(document, "startViewTransition", {
        configurable: true,
        value: (update: () => void) => {
          callbacks.push(update);
          const { promise: finished, resolve } = Promise.withResolvers<void>();
          finishes.push(resolve);

          return { ready: Promise.resolve(), updateCallbackDone: Promise.resolve(), finished, skipTransition() {} };
        },
      });

      renderShell();
      await expect.element(page.getByText("Access loaded")).toBeVisible();

      const button = document.querySelector<HTMLButtonElement>('button[aria-label="Toggle appearance"]');
      expect(button).not.toBeNull();
      button?.click();
      button?.click();
      expect(callbacks).toHaveLength(1);
      for (const update of callbacks) {
        update();
      }

      expect(root.classList.contains("light")).toBe(true);
      expect(root.classList.contains("dark")).toBe(false);
      expect(localStorage.getItem("taskmigo-appearance")).toBe("light");
    } finally {
      for (const finish of finishes) {
        finish();
      }
      if (original) {
        Object.defineProperty(document, "startViewTransition", original);
      } else {
        Reflect.deleteProperty(document, "startViewTransition");
      }
      if (previous === null) {
        localStorage.removeItem("taskmigo-appearance");
      } else {
        localStorage.setItem("taskmigo-appearance", previous);
      }
      root.classList.toggle("light", previous === "light");
      root.classList.toggle("dark", previous === "dark");
    }
  },
);

test(
  "the settings of the Instance are refused to somebody without a page of it",
  {
    tags: [Features.Access, Features.General, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
    meta: { testcase: ["WORKSPACE-TC-0235:Y7yCsXD8"] },
  },
  async () => {
    sdk.uiAccess.get.mockImplementation(async ({ organizationId }) =>
      decisions(organizationId ? pagesOf(organizationId) : []),
    );

    address.pathname = "/instance/settings";
    renderShell(<WorkspaceSettings />);

    await expect.element(page.getByText("You do not have access to this page.")).toBeVisible();
    expect(document.querySelectorAll("main a")).toHaveLength(0);
  },
);

test(
  "a user shown only the Organizations of the Instance finds them on the overview",
  {
    tags: [Features.Access, Features.General, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
  },
  async () => {
    sdk.uiAccess.get.mockImplementation(async ({ organizationId }) =>
      decisions(organizationId ? [] : ["organizations.page"]),
    );

    address.pathname = "/instance/organizations";
    renderShell(<WorkspaceOverview />);

    await expect.element(page.getByRole("main").getByRole("link", { name: "Organizations" })).toBeVisible();
  },
);

test(
  "the settings of an Organization offer no page of the Instance",
  {
    tags: [Features.Access, Features.General, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
    meta: { testcase: ["WORKSPACE-TC-0146:lxCOimkl"], requirement: ["WORKSPACE-FR-0006"] },
  },
  async () => {
    address.pathname = "/org/default/settings";
    renderShell(<WorkspaceSettings />);

    await expect.poll(() => mainLinks().length).toBeGreaterThan(0);
    expect(mainLinks().filter((href) => !href.startsWith("/org/default/"))).toEqual([]);
  },
);

test(
  "somebody shown only the Roles of an Organization finds a way to them on Overview",
  {
    tags: [Features.Access, Features.General, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
    meta: { requirement: ["WORKSPACE-UI-0003"], testcase: ["WORKSPACE-TC-0237:GiQZ7HO1"] },
  },
  async () => {
    offerOrganizations();

    sdk.uiAccess.get.mockImplementation(async ({ organizationId }) =>
      decisions(organizationId ? ["organization-roles.page"] : []),
    );

    address.pathname = "/overview";
    renderShell(<WorkspaceOverview />);

    await expect
      .element(page.getByRole("main").getByRole("link", { name: "Explore team" }))
      .toHaveAttribute("href", "/org/default/roles");

    await expect
      .element(page.getByText("No workspace resources are available to your account.", { exact: false }))
      .not.toBeInTheDocument();
  },
);

/** Keeps the test page open when a link is followed. */
function stay(event: Event) {
  if (event.target instanceof Element && event.target.closest("a")) {
    event.preventDefault();
  }
}

/** Puts the test on a narrow screen, where the navigation is a drawer, until it ends. */
async function onNarrowScreen() {
  const { innerWidth, innerHeight } = globalThis;

  onTestFinished(async () => {
    document.removeEventListener("click", stay, { capture: true });
    await page.viewport(innerWidth, innerHeight);
  });

  document.addEventListener("click", stay, { capture: true });
  await page.viewport(390, 844);
}

const phoneDrawer = page.getByRole("dialog", { name: "Taskmigo" });
const navigationButton = page.getByRole("button", { name: "Open navigation" });

test(
  "a tap on Instance administration in the switcher of the drawer opens it, and the drawer then names it",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.People,
      Features.Tickets,
      Browsers.Touch,
    ],
    meta: { requirement: ["WORKSPACE-UI-0002", "WORKSPACE-UI-0010"], testcase: ["WORKSPACE-TC-0232:Jg9t9_kv"] },
  },
  async () => {
    offerOrganizations();
    await onNarrowScreen();
    renderShell();
    const entry = page.getByRole("link", { name: "Instance administration" });

    await userEvent.click(navigationButton);
    await userEvent.click(phoneDrawer.getByRole("button", { name: "Organization: Default" }));
    await expect.element(entry).toHaveAttribute("href", "/instance/users");
    await userEvent.click(entry);

    await expect.element(entry).not.toBeInTheDocument();
    await expect.element(phoneDrawer).not.toBeInTheDocument();

    // The address of the test stands still, so the page of the Instance is opened anew.
    cleanup();
    address.pathname = "/instance/users";
    renderShell();
    await userEvent.click(navigationButton);

    await expect.element(phoneDrawer.getByRole("button", { name: "Instance administration" })).toBeVisible();
  },
);

const website = {
  id: "22222222-2222-4222-8222-222222222222",
  key: "website",
  name: "Website",
  status: "ACTIVE",
  organization: { id: "11111111-1111-4111-8111-111111111111", key: "Acme", name: "Acme" },
};

test.each([
  { kind: "an Organization", entry: /^Acme$/, href: "/org/acme/tickets" },
  { kind: "a Project", entry: /^Website/, href: "/org/acme/project/website/tickets" },
])(
  "a tap on $kind in the switcher of the drawer leads to its Tickets and closes both",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.People,
      Features.Tickets,
      Browsers.Touch,
    ],
    meta: { requirement: ["WORKSPACE-UI-0002", "WORKSPACE-UI-0010"], testcase: ["WORKSPACE-TC-0370:jA2SHBH9"] },
  },
  async ({ entry, href }) => {
    offerOrganizations();
    sdk.projects.available.mockResolvedValue({ ok: true, value: { success: true, data: [website] } } as never);

    onTestFinished(() => {
      sdk.projects.available.mockResolvedValue({ ok: true, value: { success: true, data: [] } });
    });

    await onNarrowScreen();
    renderShell();
    const choices = page.getByRole("list", { name: "Organizations and projects" });

    await userEvent.click(navigationButton);
    await userEvent.click(phoneDrawer.getByRole("button", { name: "Organization: Default" }));
    await expect.element(choices.getByRole("link", { name: entry })).toHaveAttribute("href", href);
    await userEvent.click(choices.getByRole("link", { name: entry }));

    await expect.element(choices).not.toBeInTheDocument();
    await expect.element(phoneDrawer).not.toBeInTheDocument();
  },
);

const offered = () =>
  [...phoneDrawer.element().querySelectorAll("nav a")].map((link) => link.getAttribute("aria-label"));

test(
  "the drawer offers every page that is shown, and a tap on one closes the drawer",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.People,
      Features.Tickets,
      Browsers.Touch,
    ],
    meta: { requirement: ["WORKSPACE-UI-0002"], testcase: ["WORKSPACE-TC-0371:j7HzarVj"] },
  },
  async () => {
    sdk.uiAccess.get.mockImplementation(async ({ organizationId }) =>
      decisions(pagesOf(organizationId).filter((id) => id !== "organization-groups.page")),
    );

    await onNarrowScreen();
    renderShell();
    await userEvent.click(navigationButton);

    await expect
      .poll(offered)
      .toEqual(["Overview", "Tickets", "Projects", "People", "Directory", "Roles", "Organization settings"]);

    const roles = phoneDrawer.getByRole("link", { name: "Roles", exact: true });
    await expect.element(roles).toHaveAttribute("href", "/org/default/roles");
    await userEvent.click(roles);

    await expect.element(phoneDrawer).not.toBeInTheDocument();
  },
);

test.each([
  {
    place: "Close in the drawer",
    tap: () => userEvent.click(phoneDrawer.getByRole("button", { name: "Close" })),
  },
  {
    // The drawer covers the left part of the screen.
    place: "the page beside it",
    tap: () =>
      page
        .elementLocator(document.querySelector<HTMLElement>('[data-slot="sheet-overlay"]')!)
        .click({ position: { x: 370, y: 420 } }),
  },
])(
  "a tap on $place closes the drawer and gives the focus back",
  {
    tags: [
      Features.Access,
      Features.General,
      Features.Organizations,
      Features.People,
      Features.Tickets,
      Browsers.Touch,
    ],
    meta: { requirement: ["WORKSPACE-UI-0002"], testcase: ["WORKSPACE-TC-0372:Zj_0cEj3"] },
  },
  async ({ tap }) => {
    await onNarrowScreen();
    renderShell();
    await userEvent.click(navigationButton);
    await expect.element(phoneDrawer).toBeVisible();

    await tap();

    await expect.element(phoneDrawer).not.toBeInTheDocument();
    await expect.element(navigationButton).toHaveFocus();
    // A click fails when something still covers the page.
    await userEvent.click(page.getByText("Access loaded"));
  },
);

test(
  "somebody shown Tickets and Roles, but no people or Groups, finds a way to Roles on Overview",
  {
    tags: [Features.Access, Features.General, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
    meta: { requirement: ["WORKSPACE-UI-0003"], testcase: ["WORKSPACE-TC-0241:a2JiaRE-"] },
  },
  async () => {
    offerOrganizations();

    sdk.uiAccess.get.mockImplementation(async ({ organizationId }) =>
      decisions(organizationId ? ["tickets.page", "organization-roles.page"] : []),
    );

    address.pathname = "/overview";
    renderShell(<WorkspaceOverview />);

    await expect
      .element(page.getByRole("main").getByRole("link", { name: "Explore team" }))
      .toHaveAttribute("href", "/org/default/roles");
  },
);

test(
  "the navigation of an organization leads to its projects",
  {
    tags: [Features.Access, Features.General, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
    meta: { requirement: ["WORKSPACE-UI-0010", "WORKSPACE-FR-0002"], testcase: ["WORKSPACE-TC-0282:cZl1MUYf"] },
  },
  async () => {
    renderShell();
    await expect.element(page.getByText("Access loaded")).toBeVisible();

    await expect.poll(sidebarLinks).toContain("Projects");

    expect(document.querySelector('aside nav a[aria-label="Projects"]')?.getAttribute("href")).toBe(
      "/org/default/projects",
    );
  },
);

test(
  "the drawer of a phone offers only the shown pages, also after they change while it is open",
  {
    tags: [Features.Access, Features.General, Features.Organizations, Browsers.Touch],
    meta: {
      requirement: ["AUTHORIZATION-UI-0007", "AUTHORIZATION-BR-0039"],
      testcase: ["UI-ACCESS-TC-0002:Hrt_-l2z"],
    },
  },
  async () => {
    offerOrganizations();

    sdk.uiAccess.get.mockImplementation(async ({ organizationId }) =>
      decisions(organizationId ? ["tickets.page", "ticket-types.page", "organization-roles.page"] : []),
    );

    const { innerWidth, innerHeight } = globalThis;
    await page.viewport(390, 844);

    onTestFinished(async () => {
      focusManager.setFocused(undefined);
      await page.viewport(innerWidth, innerHeight);
    });

    renderShell();
    await userEvent.click(page.getByRole("button", { name: "Open navigation" }));
    const drawer = page.getByRole("dialog", { name: "Taskmigo" });

    const links = () => [...drawer.element().querySelectorAll("nav a")].map((link) => link.getAttribute("aria-label"));

    await expect.element(drawer).toBeVisible();
    await expect.poll(links).toEqual(["Overview", "Tickets", "Roles", "Organization settings"]);
    await expect.element(drawer.getByText("Team", { exact: true })).toBeVisible();

    // The decisions are read again when the person returns to the window.
    sdk.uiAccess.get.mockImplementation(async ({ organizationId }) =>
      decisions(organizationId ? ["tickets.page"] : []),
    );

    focusManager.setFocused(false);
    focusManager.setFocused(true);

    await expect.poll(links).toEqual(["Overview", "Tickets"]);
    await expect.element(drawer.getByText("Team", { exact: true })).not.toBeInTheDocument();
  },
);
