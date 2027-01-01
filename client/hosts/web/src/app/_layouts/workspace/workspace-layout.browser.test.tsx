import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Organization } from "@taskmigo/protocol";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { cleanup, render } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { page, userEvent, type Locator } from "vitest/browser";
import { HostShutdownContext } from "#/internal/runtime/connection/connection-context.ts";
import { UI_MANIFEST_VERSION } from "#/internal/shared/ui-access/ui-resources.generated.ts";
// The sidebar, the compact rail and the height of a dialog come from styles of the application.
import "#/test/application-styles.ts";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { destinations } from "./navigation.ts";
import { WorkspaceShell } from "./WorkspaceShell.tsx";
import { Browsers, Features } from "../../../../../../test/tags";

const address = vi.hoisted(() => {
  // next/link reads build-time variables that only the Next.js compiler replaces.
  Object.assign(globalThis, { process: { env: {} } });

  return { pathname: "/org/default/tickets" };
});

vi.mock("next/navigation", () => ({
  usePathname: () => address.pathname,
  useSearchParams: () => new URLSearchParams(),
}));

const accountSettings = vi.hoisted(() => ({
  ok: true,
  value: {
    success: true,
    data: {
      language: "provider",
      themeColor: "indigo",
      commentOrder: "desc",
      discussionOrder: "desc",
      timeZone: "UTC",
      timeZoneRules: { name: "UTC", initialOffset: 0, changes: [] },
    },
  },
}));

const sdk = vi.hoisted(() => ({
  uiAccess: { get: vi.fn<(input: { organizationId?: string }) => Promise<unknown>>() },
  accountSettings: {
    get: vi.fn(async () => accountSettings),
    change: vi.fn(async (_change: object) => accountSettings),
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

const pagesOf = (organizationId: string | undefined) =>
  (organizationId ? destinations.organization : destinations.instance).map(({ resource }) => resource.id as string);

const twoOrganizations: Organization[] = [
  { id: "00000000-0000-5000-8000-000000000001", key: "Default", name: "Default", status: "ACTIVE" },
  { id: "11111111-1111-4111-8111-111111111111", key: "Acme", name: "Acme", status: "ACTIVE" },
];

/** Keeps the test page open when a link is followed. */
function stay(event: Event) {
  if (event.target instanceof Element && event.target.closest("a")) {
    event.preventDefault();
  }
}

beforeEach(() => {
  address.pathname = "/org/default/tickets";
  sdk.organizations.available.mockResolvedValue({ ok: true, value: { success: true, data: twoOrganizations } });
  sdk.uiAccess.get.mockImplementation(async ({ organizationId }) => decisions(pagesOf(organizationId)));
  sdk.accountSettings.change.mockClear();
  document.addEventListener("click", stay, { capture: true });
});

afterEach(() => {
  cleanup();
  document.removeEventListener("click", stay, { capture: true });
});

function renderShell() {
  render(
    <IntlTestProvider>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <HostShutdownContext value={() => {}}>
          <SDKProvider sdk={sdk as never}>
            <DialogScope>
              <WorkspaceShell name="Ada Lovelace" languagePreference="provider">
                <p>Page content</p>
              </WorkspaceShell>
            </DialogScope>
          </SDKProvider>
        </HostShutdownContext>
      </QueryClientProvider>
    </IntlTestProvider>,
  );
}

async function onScreen(width: number, height: number) {
  const { innerWidth, innerHeight } = globalThis;
  onTestFinished(() => page.viewport(innerWidth, innerHeight));
  await page.viewport(width, height);
}

/** Whether the element can be brought wholly into the window. */
function isReachable(locator: Locator) {
  const element = locator.element();
  element.scrollIntoView({ block: "nearest" });
  const { top, bottom, left, right } = element.getBoundingClientRect();

  return top >= 0 && left >= 0 && bottom <= innerHeight && right <= innerWidth;
}

/** Opens the switcher with the keyboard. */
async function openSwitcher(name: string) {
  const trigger = page.getByRole("button", { name });
  await expect.element(trigger).toBeVisible();
  (trigger.element() as HTMLElement).focus();
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByRole("searchbox", { name: "Search by name or key" })).toHaveFocus();
}

const tags = [Features.Access, Features.General, Features.Organizations];

test(
  "Instance administration is chosen with the keyboard alone and is then announced as the selected scope",
  {
    tags: [...tags, Browsers.Fine],
    meta: { requirement: ["WORKSPACE-UI-0002", "WORKSPACE-UI-0010"], testcase: ["WORKSPACE-TC-0368:rcXWGMdV"] },
  },
  async () => {
    await onScreen(1280, 800);
    renderShell();
    const entry = page.getByRole("link", { name: "Instance administration" });

    await openSwitcher("Organization: Default");
    await expect.element(entry).not.toHaveAttribute("aria-current");
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    await expect.element(entry).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect.element(entry).not.toBeInTheDocument();

    // The address of the test stands still, so the page of the Instance is opened anew.
    cleanup();
    address.pathname = "/instance/users";
    renderShell();
    await openSwitcher("Instance administration");

    await expect.element(entry).toHaveAttribute("aria-current", "true");
  },
);

test(
  "every target of the compact rail of a tablet is at least 44 by 44 pixels and is read by its name",
  {
    tags: [...tags, Browsers.Touch],
    meta: { requirement: ["WORKSPACE-UI-0002", "WORKSPACE-UI-0010"], testcase: ["WORKSPACE-TC-0375:ozHdPPgH"] },
  },
  async () => {
    await onScreen(834, 1194);
    renderShell();
    const rail = page.getByRole("complementary");
    const switcher = rail.getByRole("button", { name: "Organization: Default" });
    await expect.element(switcher).toBeVisible();

    const names = () => [...rail.element().querySelectorAll("nav a")].map((link) => link.getAttribute("aria-label"));

    await expect
      .poll(names)
      .toEqual(["Overview", "Tickets", "Projects", "People", "Directory", "Groups", "Roles", "Organization settings"]);

    const targets = [
      switcher,
      rail.getByRole("button", { name: "Account menu" }),
      ...names().map((name) => rail.getByRole("link", { name: name!, exact: true })),
    ];

    for (const target of targets) {
      const { width, height } = target.element().getBoundingClientRect();
      expect(width).toBeGreaterThanOrEqual(44);
      expect(height).toBeGreaterThanOrEqual(44);
    }
  },
);

test(
  "on a phone held sideways, the first and last setting of the Account dialog and Close can be reached and tapped",
  {
    tags: [...tags, Browsers.Touch],
    meta: { requirement: ["WORKSPACE-UI-0004"], testcase: ["WORKSPACE-TC-0377:WOxqoN6f"] },
  },
  async () => {
    await onScreen(667, 375);
    renderShell();
    await userEvent.click(page.getByRole("banner").getByRole("button", { name: "Account menu" }));
    await userEvent.click(page.getByRole("button", { name: "My account" }));

    const account = page.getByRole("dialog", { name: "Account", exact: true });
    await expect.element(account).toBeVisible();
    await expect.poll(() => isReachable(account)).toBe(true);

    const first = account.getByRole("combobox", { name: "Language" });
    await expect.poll(() => isReachable(first)).toBe(true);
    await userEvent.click(first);
    await userEvent.click(page.getByRole("option", { name: "Follow sign-in provider" }));
    await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();

    const last = account.getByRole("combobox", { name: "Comment order" });
    await expect.element(last).toBeEnabled();
    await expect.poll(() => isReachable(last)).toBe(true);
    await userEvent.click(last);
    await userEvent.click(page.getByRole("option", { name: "Oldest first" }));
    await expect.poll(() => sdk.accountSettings.change.mock.lastCall?.[0]).toEqual({ commentOrder: "asc" });

    const close = account.getByRole("button", { name: "Close" });
    await expect.poll(() => isReachable(close)).toBe(true);
    await userEvent.click(close);

    await expect.element(account).not.toBeInTheDocument();
  },
);
