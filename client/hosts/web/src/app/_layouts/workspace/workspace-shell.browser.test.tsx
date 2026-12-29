import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { cleanup, render } from "@testing-library/react";
import type { ComponentProps, ReactNode } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { HostShutdownContext } from "#/internal/runtime/connection/connection-context.ts";
import { WorkspaceSettings } from "#/app/(authenticated)/(workspace)/settings/WorkspaceSettings.tsx";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { useWorkspaceAccess } from "./WorkspaceAccess.tsx";
import { WorkspaceShell } from "./WorkspaceShell.tsx";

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
  usePathname: () => "/work/tickets",
  useSearchParams: () => new URLSearchParams(),
}));

const sdk = vi.hoisted(() => ({
  // A version of its own would ask for a reload; these tests are not about the decisions.
  uiAccess: { get: vi.fn(async () => ({ ok: false, status: 403 })) },
  accountSettings: {
    get: vi.fn(async () => ({
      ok: true,
      value: { success: true, data: { language: "provider", themeColor: "indigo" } },
    })),
  },
  organizations: { available: vi.fn(async () => ({ ok: true, value: { success: true, data: [] } })) },
  workspace: {
    canRead: vi.fn<(input: { destination: string }) => Promise<{ ok: boolean; status: number }>>(async () => ({
      ok: true,
      status: 200,
    })),
  },
}));

// The notice has its own tests; here it would only add requests.
vi.mock("#/features/account/time-zone/TimeZoneNotice.tsx", () => ({ TimeZoneNotice: () => false }));

vi.mock("#/internal/runtime/connection/SdkConnectionProvider.tsx", () => ({
  useConnection: () => ({ status: "ready", sdk }),
  SdkReady: ({ children }: ComponentProps<"div">) => children,
}));

afterEach(cleanup);

const contentRendered = vi.fn();

function Content() {
  contentRendered();
  const { items } = useWorkspaceAccess();

  return <p>{items ? "Access loaded" : "Loading access"}</p>;
}

function renderShell(content: ReactNode = <Content />) {
  render(
    <IntlTestProvider>
      <QueryClientProvider client={new QueryClient()}>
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

test("collapsing the sidebar does not re-render navigation or access consumers", async () => {
  renderShell();
  await expect.element(page.getByText("Access loaded")).toBeVisible();
  linkStyled.mockClear();
  contentRendered.mockClear();

  // The test stylesheet lacks the host's responsive utilities, so activate the control without a pointer.
  document.querySelector<HTMLButtonElement>('button[aria-label="Toggle sidebar"]')?.click();

  await expect.poll(() => document.querySelector("aside")?.dataset["compact"]).toBe("true");
  expect(linkStyled).not.toHaveBeenCalled();
  expect(contentRendered).not.toHaveBeenCalled();
});

test(
  "retrying after an incomplete discovery asks again and clears the failure",
  { meta: { testcase: ["WORKSPACE-TC-0046:iP93bSOB"] } },
  async () => {
    sdk.workspace.canRead.mockResolvedValueOnce({ ok: false, status: 500 });
    renderShell();
    await expect.element(page.getByRole("alert")).toBeVisible();

    [...document.querySelectorAll("button")].find((button) => button.textContent === "Try again")?.click();

    await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
  },
);

test(
  "a user who may not manage organizations sees no Organizations in Settings, and no failure",
  { meta: { testcase: ["WORKSPACE-TC-0146:zdpx19kB"], requirement: ["WORKSPACE-FR-0006"] } },
  async () => {
    const answer = sdk.workspace.canRead.getMockImplementation();

    sdk.workspace.canRead.mockImplementation(async ({ destination }) =>
      destination === "organizations" ? { ok: false, status: 403 } : { ok: true, status: 200 },
    );

    renderShell(<WorkspaceSettings />);

    await expect.element(page.getByRole("link", { name: /^Configuration/ })).toBeVisible();
    await expect.element(page.getByRole("link", { name: /^People with access/ })).toBeVisible();
    await expect.element(page.getByRole("link", { name: /^Organizations/ })).not.toBeInTheDocument();
    await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
    expect(document.querySelector('button[aria-label^="Organization:"]')).toBeNull();
    sdk.workspace.canRead.mockImplementation(answer!);
  },
);

test(
  "My account opens over the page and gives focus back to the account menu",
  { meta: { requirement: ["WORKSPACE-UI-0004"], testcase: ["WORKSPACE-TC-0049:LAWmzN5k"] } },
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
      .toHaveTextContent("Follow sign-in provider");

    await expect.element(page.getByRole("button", { name: "My account" })).not.toBeInTheDocument();

    await userEvent.keyboard("{Escape}");

    await expect.element(account).not.toBeInTheDocument();
    await expect.element(menu).toHaveFocus();
  },
);

test(
  "Escape closes the navigation drawer and gives focus back to its button",
  { meta: { requirement: ["WORKSPACE-UI-0002"] } },
  async () => {
    renderShell();
    const navigation = page.getByRole("button", { name: "Open navigation" });
    const drawer = page.getByRole("dialog", { name: "Taskmigo" });
    await userEvent.click(navigation);
    await expect.element(drawer).toBeVisible();

    await userEvent.keyboard("{Escape}");

    await expect.element(drawer).not.toBeInTheDocument();
    await expect.element(navigation).toHaveFocus();
  },
);

test(
  "My account in the navigation drawer replaces the drawer",
  { meta: { requirement: ["WORKSPACE-UI-0004"], testcase: ["WORKSPACE-TC-0049:LAWmzN5k"] } },
  async () => {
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
  },
);

test(
  "[#637] rapid header clicks before a snapshot return to the previous appearance",
  { meta: { requirement: ["WORKSPACE-UI-0002"] } },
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
