import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { AppLink } from "@taskmigo/protocol";
import { cleanup, render } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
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

vi.mock("next/navigation", () => ({ usePathname: () => "/work/tickets" }));

const sdk = vi.hoisted(() => {
  const list = vi.fn<
    () => Promise<{ ok: true; value: { data: { code: string; links: AppLink[] }[] } } | { ok: false; status: number }>
  >(async () => ({
    ok: true,
    value: {
      data: [
        {
          code: "tickets",
          links: [{ label: "Tickets", path: "/work/tickets", group: "workspace", icon: "clipboard-list" }],
        },
        { code: "users", links: [{ label: "People", path: "/team/people", group: "team", icon: "notKnownYet" }] },
        { code: "guarded", links: [] },
      ],
    },
  }));

  return { apps: { list } };
});

vi.mock("#/internal/runtime/connection/SdkConnectionProvider.tsx", () => ({
  useConnection: () => ({ status: "ready", sdk }),
  SdkReady: ({ children }: ComponentProps<"div">) => children,
}));

afterEach(cleanup);

const contentRendered = vi.fn();

function Content() {
  contentRendered();
  const { links } = useWorkspaceAccess();

  return <p>{links ? "Access loaded" : "Loading access"}</p>;
}

function renderShell() {
  render(
    <IntlTestProvider>
      <QueryClientProvider client={new QueryClient()}>
        <WorkspaceShell name="Ada Lovelace">
          <Content />
        </WorkspaceShell>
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

// The test stylesheet lacks the host's responsive utilities, so the sidebar is present but hidden.
function destination(name: string) {
  return page.getByRole("link", { name, includeHidden: true });
}

const discovery = {
  meta: { requirement: ["WORKSPACE-UI-0002"], issue: ["taskmigo/taskmigo#457", "taskmigo/taskmigo#617"] },
};

test("shows only the listed apps after one request", discovery, async () => {
  sdk.apps.list.mockClear();
  renderShell();

  await expect.element(destination("Tickets")).toBeInTheDocument();
  await expect.element(destination("People")).toBeInTheDocument();
  await expect.element(destination("Groups")).not.toBeInTheDocument();
  await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
  expect(sdk.apps.list).toHaveBeenCalledTimes(1);
});

test("a denied discovery shows no destination and no failure", discovery, async () => {
  sdk.apps.list.mockResolvedValueOnce({ ok: false, status: 403 });
  renderShell();

  await expect.element(page.getByText("Access loaded")).toBeVisible();
  await expect.element(destination("Tickets")).not.toBeInTheDocument();
  await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
});

test.each([
  ["an error response", () => Promise.resolve({ ok: false as const, status: 500 })],
  ["a lost connection", () => Promise.reject(new Error("offline"))],
])("retrying after %s asks again and clears the failure", discovery, async (_, answer) => {
  sdk.apps.list.mockImplementationOnce(answer);
  renderShell();
  await expect.element(page.getByRole("alert")).toBeVisible();

  [...document.querySelectorAll("button")].find((button) => button.textContent === "Try again")?.click();

  await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
});
