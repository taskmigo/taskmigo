import type { AvailableProject, Project } from "@taskmigo/protocol";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { AccessPlaceContext } from "#/features/identity/access-resource/access-place.ts";
import { WorkOrganizationContext } from "#/internal/runtime/organization/work-organization.ts";
import { DecidedUi } from "#/test/AllowedUi.tsx";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { ProjectList } from "./ProjectList.tsx";
import { Browsers, Features } from "../../../../../test/tags";

// next/link reads build-time variables that only the Next.js compiler replaces.
vi.hoisted(() => Object.assign(globalThis, { process: { env: {} } }));
vi.mock("#/features/account/time-zone/Instant.tsx", () => ({ Instant: ({ at }: { at: string }) => at }));

afterEach(cleanup);

const ok = (data: unknown, meta = {}) => ({ ok: true, value: { success: true, data, meta } });
const refused = (status: number) => ({ ok: false, status });

const acme = "11111111-1111-4111-8111-111111111111";

const project = (name: string, id: string, change: Partial<Project> = {}): Project => ({
  id,
  organizationId: acme,
  key: name.toLowerCase(),
  name,
  status: "ACTIVE",
  role: "OWNER",
  organizations: [{ id: acme, key: "acme", name: "Acme", role: "OWNER", archived: false }],
  ...change,
});

const website = project("Website", "22222222-2222-4222-8222-222222222222");
const mobile = project("Mobile", "33333333-3333-4333-8333-333333333333");
const ada = { id: "44444444-4444-4444-8444-444444444444", username: "ada", name: "Ada" };

/** Keeps Projects like the server, so that a change shows only after the list was read again. */
function createServer() {
  let all = [website, mobile];

  const change = (id: string, next: Partial<Project>) => {
    all = all.map((item) => (item.id === id ? { ...item, ...next } : item));

    return ok(all.find((item) => item.id === id));
  };

  return {
    list: vi.fn(async () => ok(all)),
    invitations: vi.fn(async () => ok([])),
    // Only the website can be opened; managing the other one gives no access in it.
    available: vi.fn(async () =>
      ok([
        { ...website, organization: { id: acme, key: "acme", name: "Acme" } } satisfies AvailableProject & {
          organizationId: string;
        },
      ]),
    ),
    create: vi.fn(async ({ name, key }: { name: string; key: string; administratorIds: string[] }): Promise<object> => {
      const created = project(name, crypto.randomUUID(), { key });
      all = [...all, created];

      return ok(created);
    }),
    rename: vi.fn(async ({ id, name }: { id: string; name: string }): Promise<object> => change(id, { name })),
    archive: vi.fn(async ({ id }: { id: string }) => change(id, { status: "ARCHIVED" })),
    restore: vi.fn(async ({ id }: { id: string }) => change(id, { status: "ACTIVE" })),
    history: vi.fn(async () =>
      ok([
        {
          id: "event",
          operation: "CREATE",
          actor: { username: "ada" },
          occurredAt: "2026-12-30T10:00:00Z",
          changes: [
            { field: "organizationId", after: acme },
            { field: "name", after: "Website" },
          ],
        },
      ]),
    ),
  };
}

const lookup = vi.fn(async (_input: { username: string }) =>
  ok({ userId: "55555555-5555-4555-8555-555555555555", username: "grace", displayName: "Grace Hopper" }),
);

function open({
  server = createServer(),
  mayListPeople = true,
  denied = [] as string[],
  readOnly = false,
}: {
  server?: ReturnType<typeof createServer>;
  mayListPeople?: boolean;
  denied?: string[];
  readOnly?: boolean;
} = {}) {
  render(
    <IntlTestProvider>
      <DecidedUi denied={denied}>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <SDKProvider sdk={{ projects: server, organizationPeople: { lookup } } as never}>
            <WorkOrganizationContext value={{ key: "acme", readOnly }}>
              <AccessPlaceContext value={{ organizationId: acme, readOnly }}>
                <DialogScope>
                  <ProjectList viewer={ada} mayListPeople={mayListPeople} />
                </DialogScope>
              </AccessPlaceContext>
            </WorkOrganizationContext>
          </SDKProvider>
        </QueryClientProvider>
      </DecidedUi>
    </IntlTestProvider>,
  );

  return server;
}

const row = (name: string) => page.getByRole("row").filter({ has: page.getByText(name) });
const menu = (name: string) => page.getByRole("button", { name: `Actions for ${name}` });
const action = (name: string, options?: { exact: boolean }) => page.getByRole("button", { name, ...options });
const dialog = page.getByRole("dialog").last();

async function choose(name: string, entry: string) {
  await userEvent.click(menu(name));
  await userEvent.click(action(entry));
}

const meta = { requirement: ["WORKSPACE-FR-0002"] };

test(
  "creating suggests the key and the creator, and only a project with access can be opened",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { ...meta, testcase: ["WORKSPACE-TC-0284:BWVFT1Pe"] },
  },
  async () => {
    const server = open();
    await expect.element(row("Website")).toBeVisible();

    await expect
      .element(page.getByRole("link", { name: "Website" }))
      .toHaveAttribute("href", "/org/acme/project/website/members");

    await expect.element(page.getByRole("link", { name: "Mobile", exact: false })).not.toBeInTheDocument();
    await expect.element(row("Mobile")).toMatchTextContent("You have no access in this project.");

    await userEvent.click(page.getByRole("button", { name: "New project" }));
    await expect.element(dialog.getByRole("button", { name: "Remove Ada" })).toBeVisible();
    await userEvent.fill(dialog.getByRole("textbox", { name: "Name" }), "Data Lake");
    await expect.element(dialog.getByRole("textbox", { name: "Key" })).toHaveValue("data-lake");
    await userEvent.click(dialog.getByRole("button", { name: "Create project" }));

    await expect.element(row("Data Lake")).toBeVisible();

    expect(server.create.mock.lastCall?.[0]).toEqual({
      name: "Data Lake",
      key: "data-lake",
      administratorIds: [ada.id],
      accessScope: { organizationId: acme },
    });
  },
);

test(
  "somebody who may not list people names another administrator by the exact username",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { ...meta, testcase: ["WORKSPACE-TC-0290:OlFsG9i9"] },
  },
  async () => {
    const server = open({ mayListPeople: false });
    await userEvent.click(page.getByRole("button", { name: "New project" }));
    await userEvent.fill(dialog.getByRole("textbox", { name: "Name" }), "Data Lake");
    await userEvent.click(dialog.getByRole("button", { name: "Remove Ada" }));
    await userEvent.click(dialog.getByRole("button", { name: "Choose administrators" }));
    await userEvent.fill(dialog.getByRole("textbox", { name: "Username" }), "grace");
    await userEvent.click(dialog.getByRole("button", { name: "Continue" }));
    await expect.element(dialog.getByRole("button", { name: "Remove Grace Hopper" })).toBeVisible();
    await userEvent.click(dialog.getByRole("button", { name: "Create project" }));

    await expect.element(row("Data Lake")).toBeVisible();

    expect(server.create.mock.lastCall?.[0].administratorIds).toEqual(["55555555-5555-4555-8555-555555555555"]);
    expect(lookup.mock.lastCall?.[0]).toEqual({ username: "grace", accessScope: { organizationId: acme } });
  },
);

test(
  "a refused change keeps every value and tells the reason",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { ...meta, testcase: ["WORKSPACE-TC-0285:OLZN5Kdr"] },
  },
  async () => {
    const server = createServer();
    server.create.mockResolvedValueOnce(refused(409)).mockResolvedValueOnce(refused(403));
    // An archived Organization is answered like missing permission, an archived Project with a conflict.
    server.rename.mockResolvedValueOnce(refused(409));
    open({ server });
    await userEvent.click(page.getByRole("button", { name: "New project" }));
    const name = dialog.getByRole("textbox", { name: "Name" });
    await userEvent.fill(name, "Website");
    await userEvent.click(dialog.getByRole("button", { name: "Create project" }));
    await expect.element(dialog.getByRole("alert")).toMatchTextContent("already has this key");
    await expect.element(name).toHaveValue("Website");

    await userEvent.fill(name, "Another");
    await userEvent.click(dialog.getByRole("button", { name: "Create project" }));
    await expect.element(dialog.getByRole("alert")).toMatchTextContent("or the organization is archived");
    await expect.element(name).toHaveValue("Another");
    await userEvent.click(dialog.getByRole("button", { name: "Cancel" }));

    await choose("Mobile", "Rename");
    await userEvent.fill(name, "Apps");
    await userEvent.click(dialog.getByRole("button", { name: "Save name" }));

    await expect
      .element(dialog.getByRole("alert"))
      .toMatchTextContent("The project is archived, or your organization no longer owns it.");

    await expect.element(name).toHaveValue("Apps");
  },
);

test(
  "archiving asks first, and only the actions that the user may use are offered",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { ...meta, testcase: ["WORKSPACE-TC-0286:a6KWJsg-"] },
  },
  async () => {
    const server = open();
    await choose("Website", "Archive");
    const question = page.getByRole("alertdialog");
    await expect.element(question).toMatchTextContent("It becomes read-only.");
    expect(server.archive).not.toHaveBeenCalled();
    await userEvent.click(question.getByRole("button", { name: "Archive project" }));

    await expect.element(row("Website")).toMatchTextContent("Archived");
    await userEvent.click(menu("Website"));
    await expect.element(action("Restore")).toBeVisible();
    await expect.element(action("Rename", { exact: false })).not.toBeInTheDocument();
    await expect.element(action("Archive", { exact: false })).not.toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    cleanup();

    // The website stays archived, so that restoring it would be offered to somebody who may.
    open({
      server,
      denied: ["create", "rename", "archive", "restore"].map((name) => `projects.actions.${name}`),
    });

    await userEvent.click(menu("Mobile"));
    await expect.element(action("View history")).toBeVisible();
    await expect.element(action("Rename", { exact: false })).not.toBeInTheDocument();
    await expect.element(action("Archive", { exact: false })).not.toBeInTheDocument();
    await expect.element(page.getByRole("button", { name: "New project", exact: false })).not.toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await userEvent.click(menu("Website"));
    await expect.element(action("View history")).toBeVisible();
    await expect.element(action("Restore", { exact: false })).not.toBeInTheDocument();
  },
);

test(
  "a list of openable projects that cannot be read says so and can be read again",
  { tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine], meta },
  async () => {
    const server = createServer();
    server.available.mockResolvedValueOnce(refused(500) as never);
    open({ server });

    await expect.element(page.getByRole("alert")).toMatchTextContent("Unable to load your projects");
    await userEvent.click(page.getByRole("button", { name: "Try again" }));
    await expect.element(page.getByRole("link", { name: "Website" })).toBeVisible();
  },
);

test(
  "the history does not show the identity of the organization",
  { tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine], meta },
  async () => {
    open();
    await choose("Website", "View history");

    await expect.element(dialog.getByText("Website")).toBeVisible();
    await expect.element(dialog.getByText(acme, { exact: false })).not.toBeInTheDocument();
  },
);
