import { focusManager, QueryClient, QueryClientProvider, useMutation } from "@tanstack/react-query";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { DialogScope, useDialogs } from "@taskmigo/ui/Dialogs";
import { createAppQueryClient } from "#/internal/runtime/query/query-client.ts";
import { recoverExpiredSession } from "#/internal/runtime/session/session-recovery.ts";
import { SdkRequestError } from "#/internal/shared/resources/sdk-result.ts";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { UIAccessProvider, UIAccessRefresher } from "#/internal/shared/ui-access/UiAccessProvider.tsx";
import { useUIFamilyAccess } from "#/internal/shared/ui-access/ui-access-context.ts";
import { UI_MANIFEST_VERSION } from "#/internal/shared/ui-access/ui-resources.generated.ts";
import { UIResource } from "#/internal/shared/ui-access/UiResource.tsx";
import { UIAccessNotice } from "#/features/shared/ui-access/UiAccessNotice.tsx";
import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { Browsers, Features } from "../../../../../../test/tags";

interface Answer {
  ok: boolean;
  status?: number;
  value?: { success: true; data: { manifestVersion: string; allowed: string[] }; meta: object };
}

const server = vi.hoisted(() => ({
  /** What each access scope allows, by Organization or "instance". */
  allowed: new Map<string, string[]>(),
  status: 200,
  /** Access scopes that the server refuses to the person. */
  refused: new Set<string>(),
  version: "",
  /** Holds the answers for an access scope until they are released. */
  held: new Map<string, (() => void)[]>(),
}));

const sdk = vi.hoisted(() => ({
  uiAccess: { get: vi.fn<(input: { organizationId?: string }) => Promise<Answer>>() },
}));

const location = vi.hoisted(() => ({ pathname: "/org/default/tickets" }));

vi.mock("next/navigation", () => ({ usePathname: () => location.pathname }));

vi.mock("#/internal/runtime/connection/SdkConnectionProvider.tsx", () => ({
  useConnection: () => ({ status: "ready", sdk }),
}));

const first = "11111111-1111-4111-8111-111111111111";
const second = "22222222-2222-4222-8222-222222222222";

function answer(scope: string): Answer {
  if (server.refused.has(scope)) {
    return { ok: false, status: 403 };
  }

  return server.status === 200
    ? {
        ok: true,
        value: {
          success: true,
          data: { manifestVersion: server.version, allowed: server.allowed.get(scope) ?? [] },
          meta: {},
        },
      }
    : { ok: false, status: server.status };
}

beforeEach(() => {
  server.allowed = new Map();
  server.held = new Map();
  server.status = 200;
  server.refused = new Set();
  server.version = UI_MANIFEST_VERSION;
  location.pathname = "/org/default/tickets";

  sdk.uiAccess.get.mockImplementation(async ({ organizationId }) => {
    const scope = organizationId ?? "instance";
    const answered = answer(scope);
    const held = server.held.get(scope);

    if (held) {
      await new Promise<void>((resolve) => held.push(resolve));
    }

    return answered;
  });
});

afterEach(() => {
  cleanup();
  sdk.uiAccess.get.mockReset();
  focusManager.setFocused(undefined);
});

function hold(scope: string) {
  server.held.set(scope, []);
}

function release(scope: string) {
  const held = server.held.get(scope) ?? [];
  server.held.delete(scope);
  for (const resolve of held) {
    resolve();
  }
}

/** The person leaves the window and comes back. */
function returnToWindow() {
  focusManager.setFocused(false);
  focusManager.setFocused(true);
}

/** The query cache tells React of an answer in a later task, so a check for no change has to wait for that render. */
function rendered() {
  return new Promise((resolve) => setTimeout(resolve, 100));
}

function Save({ status }: { status: number }) {
  const save = useMutation({
    mutationFn: async (_value: string) => {
      if (status !== 200) {
        throw new SdkRequestError(status);
      }
    },
  });

  return (
    <>
      <button type="button" onClick={() => save.mutate("value")}>
        Save
      </button>
      {save.isError && <p>Refused</p>}
    </>
  );
}

function Fields() {
  const allowed = useUIFamilyAccess("tickets.create.custom-fields" as never);

  return <p>Fields: {["salary", "Salary"].filter((member) => allowed(member) === "allowed").join(",") || "none"}</p>;
}

function Screen() {
  return (
    <>
      <UIAccessNotice />
      <UIResource id="tickets.page" label="Tickets" context="organization">
        <p>Tickets here</p>
        <label>
          Title
          <input defaultValue="" />
        </label>
      </UIResource>
      <UIResource
        id="configuration.detail.comment-retention"
        label="Comment retention"
        context="instance"
        fallback={<p>No retention</p>}
      >
        <p>Retention here</p>
      </UIResource>
      <UIPageGuard id="people.page">
        <p>People here</p>
      </UIPageGuard>
    </>
  );
}

function tree(client: QueryClient, organizationId: string, children = <Screen />) {
  return (
    <IntlTestProvider>
      <QueryClientProvider client={client}>
        <UIAccessProvider organizationId={organizationId} settled>
          {children}
        </UIAccessProvider>
      </QueryClientProvider>
    </IntlTestProvider>
  );
}

const denied = (options?: { exact: boolean }) => page.getByText("You do not have access to this page.", options);

test(
  "shows only what the answers list",
  {
    tags: [Features.Access, Features.Organizations, Features.Search, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-BR-0039", "AUTHORIZATION-FR-0021"] },
  },
  async () => {
    server.allowed.set(first, ["tickets.page"]);
    server.allowed.set("instance", ["people.page"]);
    render(tree(new QueryClient(), first));

    await expect.element(page.getByText("Tickets here")).toBeVisible();
    await expect.element(page.getByText("People here")).toBeVisible();
    await expect.element(page.getByText("No retention")).toBeVisible();
    await expect.element(page.getByText("Retention here", { exact: false })).not.toBeInTheDocument();
    await expect.element(denied({ exact: false })).not.toBeInTheDocument();
  },
);

test(
  "shows loading and nothing protected while the decisions are read",
  {
    tags: [Features.Access, Features.Organizations, Features.Search, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-BR-0039", "AUTHORIZATION-UI-0007"], testcase: ["ACCESS-TC-0199:fZ-68XtL"] },
  },
  async () => {
    server.allowed.set("instance", ["people.page"]);
    hold(first);
    hold("instance");
    render(tree(new QueryClient(), first));

    await expect.poll(() => document.querySelector("[data-slot=skeleton]")).not.toBeNull();
    await expect.element(denied({ exact: false })).not.toBeInTheDocument();
    await expect.element(page.getByText("Tickets here", { exact: false })).not.toBeInTheDocument();
    await expect.element(page.getByText("People here", { exact: false })).not.toBeInTheDocument();
    await expect.element(page.getByText("No retention", { exact: false })).not.toBeInTheDocument();

    release("instance");
    release(first);

    await expect.element(page.getByText("People here")).toBeVisible();
    await expect.element(denied({ exact: false })).not.toBeInTheDocument();
  },
);

test(
  "shows the missing access of a page that is not listed",
  {
    tags: [Features.Access, Features.Organizations, Features.Search, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-UI-0007"] },
  },
  async () => {
    render(tree(new QueryClient(), first));

    await expect.element(denied()).toBeVisible();
    await expect.element(page.getByText("People here", { exact: false })).not.toBeInTheDocument();
  },
);

test(
  "shows nothing of the previous Organization after a switch, also when its answer arrives late",
  {
    tags: [Features.Access, Features.Organizations, Features.Search, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-BR-0039"], testcase: ["ACCESS-TC-0196:Rw00F2yD"] },
  },
  async () => {
    server.allowed.set(first, ["tickets.page"]);
    const client = new QueryClient();
    const view = render(tree(client, first));
    await expect.element(page.getByText("Tickets here")).toBeVisible();

    // A refresh of the first Organization is still running when the person switches.
    hold(first);
    returnToWindow();
    hold(second);
    view.rerender(tree(client, second));

    await expect.element(page.getByText("Tickets here", { exact: false })).not.toBeInTheDocument();
    release(first);
    await rendered();
    await expect.element(page.getByText("Tickets here", { exact: false })).not.toBeInTheDocument();
    release(second);
    await rendered();
    await expect.element(page.getByText("Tickets here", { exact: false })).not.toBeInTheDocument();
  },
);

test(
  "shows the next User nothing of the one before, also while their decisions are read",
  {
    tags: [Features.Access, Features.Organizations, Features.Search, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-BR-0039"], testcase: ["ACCESS-TC-0197:rpOFaiZV"] },
  },
  async () => {
    server.allowed.set(first, ["tickets.page"]);
    server.allowed.set("instance", ["people.page"]);
    // Even the same query cache keeps no decision once the workspace of the first User is gone.
    const client = new QueryClient();
    render(tree(client, first));
    await expect.element(page.getByText("Tickets here")).toBeVisible();
    await expect.element(page.getByText("People here")).toBeVisible();

    cleanup();
    await rendered();
    server.allowed = new Map();
    hold(first);
    hold("instance");
    render(tree(client, first));
    await rendered();

    await expect.element(page.getByText("Tickets here", { exact: false })).not.toBeInTheDocument();
    await expect.element(page.getByText("People here", { exact: false })).not.toBeInTheDocument();

    release("instance");
    release(first);
    await expect.element(denied()).toBeVisible();
    await expect.element(page.getByText("Tickets here", { exact: false })).not.toBeInTheDocument();
  },
);

test(
  "leaves to sign-in when the session ended while the decisions were read",
  {
    tags: [Features.Access, Features.Organizations, Features.Search, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-UI-0007"], testcase: ["ACCESS-TC-0198:6rl66wpl"] },
  },
  async () => {
    server.status = 401;
    const navigate = vi.fn();

    const client = createAppQueryClient((error, queries) => {
      recoverExpiredSession(error, queries, "/org/default/tickets", navigate);
    });

    render(tree(client, first));

    await expect.poll(() => navigate.mock.calls.length).toBe(1);
    expect(navigate).toHaveBeenCalledWith("/api/auth/login?returnTo=%2Forg%2Fdefault%2Ftickets");
    await expect.element(denied({ exact: false })).not.toBeInTheDocument();
  },
);

test(
  "hides protected parts when the decisions cannot be read and reads them again on request",
  {
    tags: [Features.Access, Features.Organizations, Features.Search, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-BR-0039", "AUTHORIZATION-UI-0007"] },
  },
  async () => {
    server.status = 500;
    server.allowed.set(first, ["tickets.page"]);
    render(tree(new QueryClient(), first));

    const failure = page.getByText("Some parts of this page could not be loaded.");
    await expect.element(failure).toBeVisible();
    await expect.element(page.getByText("Tickets here", { exact: false })).not.toBeInTheDocument();
    await expect.element(denied({ exact: false })).not.toBeInTheDocument();

    server.status = 200;
    await userEvent.click(page.getByRole("button", { name: "Try again" }));

    await expect.element(page.getByText("Tickets here")).toBeVisible();
    await expect.element(failure).not.toBeInTheDocument();
  },
);

test(
  "removes a revoked part when the person returns to the window or opens another page",
  {
    tags: [Features.Access, Features.Organizations, Features.Search, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-FR-0021"] },
  },
  async () => {
    server.allowed.set(first, ["tickets.page"]);
    server.allowed.set("instance", ["configuration.detail.comment-retention"]);
    const client = new QueryClient();
    const view = render(tree(client, first));
    await expect.element(page.getByText("Tickets here")).toBeVisible();

    server.allowed.set(first, []);
    returnToWindow();
    await expect.element(page.getByText("Tickets here", { exact: false })).not.toBeInTheDocument();

    server.allowed.set("instance", []);
    location.pathname = "/people";
    view.rerender(tree(client, first));
    await expect.element(page.getByText("No retention")).toBeVisible();
  },
);

/** A list with a typed filter, a selected row, a half-filled form and a dialog, all on a protected page. */
function Work() {
  const { confirm } = useDialogs();

  return (
    <UIResource id="tickets.page" label="Tickets" context="organization">
      <input aria-label="Filter" />
      <label>
        <input type="checkbox" />
        First ticket
      </label>
      <input aria-label="Title" />
      <button
        type="button"
        onClick={() =>
          void confirm({ title: "Delete ticket?", description: "", confirmLabel: "Delete", cancelLabel: "Keep" })
        }
      >
        Delete
      </button>
    </UIResource>
  );
}

test(
  "keeps a typed filter, a selection, a half-filled form and an open dialog while unchanged access is read again",
  {
    tags: [Features.Access, Features.Organizations, Features.Search, Browsers.Fine],
    meta: {
      requirement: ["AUTHORIZATION-FR-0021", "AUTHORIZATION-UI-0007"],
      testcase: ["ACCESS-TC-0195:qopaKa0L"],
    },
  },
  async () => {
    server.allowed.set(first, ["tickets.page"]);

    render(
      tree(
        new QueryClient(),
        first,
        <DialogScope>
          <Work />
        </DialogScope>,
      ),
    );

    await userEvent.fill(page.getByRole("textbox", { name: "Filter" }), "salary");
    await userEvent.click(page.getByRole("checkbox", { name: "First ticket" }));
    await userEvent.fill(page.getByRole("textbox", { name: "Title" }), "Half written");
    await userEvent.click(page.getByRole("button", { name: "Delete" }));
    const dialog = page.getByRole("alertdialog", { name: "Delete ticket?" });
    await expect.element(dialog).toBeVisible();

    const kept = async () => {
      await expect.element(dialog).toBeVisible();
      expect(document.querySelector<HTMLInputElement>('[aria-label="Filter"]')?.value).toBe("salary");
      expect(document.querySelector<HTMLInputElement>('[type="checkbox"]')?.checked).toBe(true);
      expect(document.querySelector<HTMLInputElement>('[aria-label="Title"]')?.value).toBe("Half written");
    };

    const reads = sdk.uiAccess.get.mock.calls.length;
    hold(first);
    returnToWindow();
    await expect.poll(() => sdk.uiAccess.get.mock.calls.length).toBeGreaterThan(reads);
    await rendered();
    await kept();

    release(first);
    await rendered();
    await kept();
  },
);

test(
  "keeps the entered values when a save is refused and the decisions are read again",
  {
    tags: [Features.Access, Features.Organizations, Features.Search, Browsers.Fine],
    meta: {
      requirement: ["AUTHORIZATION-UI-0007", "AUTHORIZATION-FR-0021"],
      testcase: ["ACCESS-TC-0221:steGAD-m"],
    },
  },
  async () => {
    server.allowed.set(first, ["tickets.page"]);

    render(
      tree(
        new QueryClient(),
        first,
        <>
          <Screen />
          <Save status={403} />
        </>,
      ),
    );

    const title = page.getByRole("textbox", { name: "Title" });
    await userEvent.fill(title, "Half written");
    const reads = sdk.uiAccess.get.mock.calls.length;

    await userEvent.click(page.getByRole("button", { name: "Save" }));

    await expect.element(page.getByText("Refused")).toBeVisible();
    await expect.poll(() => sdk.uiAccess.get.mock.calls.length).toBeGreaterThan(reads);
    await expect.element(title).toHaveValue("Half written");
  },
);

test(
  "reads the decisions again after a change made through the cache of one Organization",
  {
    tags: [Features.Access, Features.Organizations, Features.Search, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-FR-0021"] },
  },
  async () => {
    server.allowed.set(first, ["tickets.page"]);
    const organization = new QueryClient();

    render(
      tree(
        new QueryClient(),
        first,
        <>
          <Screen />
          <QueryClientProvider client={organization}>
            <UIAccessRefresher />
            <Save status={200} />
          </QueryClientProvider>
        </>,
      ),
    );

    await expect.element(page.getByText("Tickets here")).toBeVisible();

    server.allowed.set(first, []);
    await userEvent.click(page.getByRole("button", { name: "Save" }));

    await expect.element(page.getByText("Tickets here", { exact: false })).not.toBeInTheDocument();
  },
);

test(
  "offers a reload for another version without reloading or losing entered values",
  {
    tags: [Features.Access, Features.Organizations, Features.Search, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-BR-0039"], testcase: ["ACCESS-TC-0201:xpa5UDm3"] },
  },
  async () => {
    server.allowed.set(first, ["tickets.page", "tickets.unknown-part"]);
    render(tree(new QueryClient(), first));
    const title = page.getByRole("textbox", { name: "Title" });
    await userEvent.fill(title, "Half written");
    await expect.element(page.getByRole("button", { name: "Reload", exact: false })).not.toBeInTheDocument();

    server.version = "another";
    returnToWindow();

    await expect.element(page.getByRole("button", { name: "Reload" })).toBeVisible();
    await expect.element(title).toHaveValue("Half written");
    await expect.element(page.getByText("No retention")).toBeVisible();
  },
);

test(
  "answers for each member of a family with its own name",
  {
    tags: [Features.Access, Features.Organizations, Features.Search, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-FR-0022"] },
  },
  async () => {
    server.allowed.set(first, ["tickets.create.custom-fields.salary"]);
    render(tree(new QueryClient(), first, <Fields />));

    await expect.element(page.getByText("Fields: salary")).toBeVisible();
  },
);

test(
  "keeps answering for an Organization that refuses the person while its decisions are read again",
  {
    tags: [Features.Access, Features.Organizations, Features.Search, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-BR-0039", "AUTHORIZATION-UI-0007"] },
  },
  async () => {
    server.refused.add(first);

    render(
      tree(
        new QueryClient(),
        first,
        <UIPageGuard id="tickets.page">
          <p>Tickets here</p>
        </UIPageGuard>,
      ),
    );

    await expect.element(denied()).toBeVisible();
    const reads = sdk.uiAccess.get.mock.calls.length;

    hold(first);
    returnToWindow();
    await expect.poll(() => sdk.uiAccess.get.mock.calls.length).toBeGreaterThan(reads);
    await rendered();

    await expect.element(denied()).toBeVisible();
    expect(document.querySelector("[data-slot=skeleton]")).toBeNull();
    release(first);
  },
);

test(
  "keeps a revoked part hidden when the read after a refusal fails",
  {
    tags: [Features.Access, Features.Organizations, Features.Search, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-BR-0039", "AUTHORIZATION-FR-0021"] },
  },
  async () => {
    server.allowed.set(first, ["tickets.page"]);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(tree(client, first));
    await expect.element(page.getByText("Tickets here")).toBeVisible();

    server.refused.add(first);
    returnToWindow();
    await expect.element(page.getByText("Tickets here", { exact: false })).not.toBeInTheDocument();

    server.refused.clear();
    server.status = 500;
    const reads = sdk.uiAccess.get.mock.calls.length;
    returnToWindow();
    await expect.poll(() => sdk.uiAccess.get.mock.calls.length).toBeGreaterThan(reads);
    await expect.poll(() => client.isFetching()).toBe(0);
    await rendered();

    await expect.element(page.getByText("Tickets here", { exact: false })).not.toBeInTheDocument();
  },
);
