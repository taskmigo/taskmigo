import type { Organization } from "@taskmigo/protocol";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { AllowedUi } from "#/test/AllowedUi.tsx";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { OrganizationList } from "./OrganizationList.tsx";
import { Browsers, Features } from "../../../../../test/tags";

// next/link reads build-time variables that only the Next.js compiler replaces.
vi.hoisted(() => Object.assign(globalThis, { process: { env: {} } }));
vi.mock("#/features/account/time-zone/Instant.tsx", () => ({ Instant: ({ at }: { at: string }) => at }));

afterEach(cleanup);

const ok = (data: unknown, meta = {}) => ({ ok: true, value: { success: true, data, meta } });
const refused = (status: number) => ({ ok: false, status });

const organization = (name: string, id: string, change: Partial<Organization> = {}): Organization => ({
  id,
  key: name.toLowerCase(),
  name,
  status: "ACTIVE",
  ...change,
});

const standard = organization("Default", "00000000-0000-5000-8000-000000000001");
const acme = organization("Acme", "11111111-1111-4111-8111-111111111111");
const vietnam = organization("Vietnam", "22222222-2222-4222-8222-222222222222", { parentId: acme.id });
const old = organization("Old", "33333333-3333-4333-8333-333333333333", { status: "ARCHIVED" });

const ada = { id: "44444444-4444-4444-8444-444444444444", username: "ada", name: "Ada" };
const grace = { id: "55555555-5555-4555-8555-555555555555", username: "grace", displayName: "Grace Hopper" };
const listPeople = vi.fn(async (_input: { expression: string }) => ok([grace]));

/** Keeps Organizations like the server, so that a change shows only after the list was read again. */
function createServer() {
  let all = [vietnam, old, standard, acme];

  const change = (id: string, next: Partial<Organization>) => {
    all = all.map((item) => (item.id === id ? { ...item, ...next } : item));

    return ok(all.find((item) => item.id === id));
  };

  return {
    list: vi.fn(async (): Promise<object> => ok(all)),
    available: vi.fn(async () => ok([standard, old])),
    create: vi.fn(async ({ name, key, parentId }: { name: string; key: string; parentId?: string }) => {
      const created = organization(name, crypto.randomUUID(), { key, parentId });
      all = [...all, created];

      return ok(created);
    }),
    rename: vi.fn(async ({ id, name }: { id: string; name: string }) => change(id, { name })),
    move: vi.fn(async ({ id, parentId }: { id: string; parentId: string | null }) => change(id, { parentId })),
    archive: vi.fn(async ({ id }: { id: string }) => change(id, { status: "ARCHIVED" })),
    restore: vi.fn(async ({ id }: { id: string }) => change(id, { status: "ACTIVE" })),
    history: vi.fn<(input: { id: string; page: number }) => Promise<object>>(async () => ok([])),
  };
}

function open(server = createServer(), viewer: ComponentProps<typeof OrganizationList>["viewer"] = ada) {
  render(
    <IntlTestProvider>
      <AllowedUi>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <SDKProvider sdk={{ organizations: server, users: { list: listPeople } } as never}>
            <DialogScope>
              <OrganizationList viewer={viewer} />
            </DialogScope>
          </SDKProvider>
        </QueryClientProvider>
      </AllowedUi>
    </IntlTestProvider>,
  );

  return server;
}

const row = (name: string) => page.getByRole("row").filter({ has: page.getByText(name) });
const menu = (name: string) => page.getByRole("button", { name: `Actions for ${name}` });
const dialog = page.getByRole("dialog").last();

const options = () =>
  page
    .getByRole("option")
    .elements()
    .map((element) => element.textContent);

async function choose(name: string, action: string) {
  await userEvent.click(menu(name));
  await userEvent.click(page.getByRole("button", { name: action }));
}

const meta = { requirement: ["WORKSPACE-UI-0011"] };

const hierarchy = { meta: { ...meta, testcase: ["WORKSPACE-TC-0165:HUmgzWWR"] } };

test(
  "the page shows every organization below its parent with key and status",
  {
    ...hierarchy,
    tags: [Features.Access, Features.Audit, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
  },
  async () => {
    const server = createServer();
    const answer = Promise.withResolvers<object>();
    server.list.mockReturnValueOnce(answer.promise);
    open(server);
    await expect.element(page.getByRole("status")).toMatchTextContent("Loading");
    await expect.element(page.getByRole("alert")).not.toBeInTheDocument();

    answer.resolve(ok([vietnam, old, standard, acme]));
    await expect.element(row("Vietnam")).toBeVisible();
    await expect.element(page.getByRole("status")).not.toBeInTheDocument();
    await expect.element(row("Vietnam")).toMatchTextContent("vietnam");

    const names = page
      .getByRole("button", { name: /^Actions for/ })
      .elements()
      .map((element) => element.getAttribute("aria-label"));

    expect(names).toEqual(["Actions for Acme", "Actions for Vietnam", "Actions for Default", "Actions for Old"]);
    await expect.element(row("Vietnam")).toMatchTextContent("in Acme");
    await expect.element(row("Old")).toMatchTextContent("Archived");
  },
);

test(
  "a failed load offers a retry",
  {
    ...hierarchy,
    tags: [Features.Access, Features.Audit, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
  },
  async () => {
    const server = createServer();
    server.list.mockResolvedValueOnce(refused(500));
    open(server);
    await expect.element(page.getByRole("alert")).toMatchTextContent("Unable to load organizations");

    await userEvent.click(page.getByRole("button", { name: "Try again" }));

    await expect.element(row("Acme")).toBeVisible();
    await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
  },
);

test(
  "the key follows the name until it is edited, and a taken key keeps every value",
  {
    tags: [Features.Access, Features.Audit, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
    meta: {
      ...meta,
      testcase: ["WORKSPACE-TC-0166:QH5Z9NpR", "WORKSPACE-TC-0167:83pOReaW", "WORKSPACE-TC-0171:GKrh0myS"],
    },
  },
  async () => {
    const server = createServer();
    server.create.mockResolvedValueOnce(refused(409) as never);
    open(server);
    await userEvent.click(page.getByRole("button", { name: "New organization" }));
    const name = dialog.getByRole("textbox", { name: "Name" });
    const key = dialog.getByRole("textbox", { name: "Key" });
    const submit = dialog.getByRole("button", { name: "Create organization" });
    await expect.element(submit).toBeDisabled();

    await userEvent.fill(name, "Đà Nẵng Office");
    await expect.element(key).toHaveValue("da-nang-office");
    await userEvent.fill(key, "acme");
    await userEvent.fill(name, "Acme Đà Nẵng");
    await expect.element(key).toHaveValue("acme");
    await userEvent.click(submit);

    await expect.element(dialog.getByRole("alert")).toMatchTextContent("Another organization already has this key.");
    await expect.element(name).toHaveValue("Acme Đà Nẵng");
    await userEvent.fill(key, "acme-dn");
    await expect.element(dialog.getByRole("alert")).not.toBeInTheDocument();
    await userEvent.click(submit);

    await expect.element(row("Acme Đà Nẵng")).toBeVisible();

    expect(server.create.mock.lastCall?.[0]).toEqual({
      name: "Acme Đà Nẵng",
      key: "acme-dn",
      administratorIds: [ada.id],
    });
  },
);

test(
  "a new organization needs an administrator, who can be somebody else than its creator",
  {
    tags: [Features.Access, Features.Audit, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
    meta: { testcase: ["WORKSPACE-TC-0142:FM25aY96"], requirement: ["WORKSPACE-FR-0003", "WORKSPACE-UI-0011"] },
  },
  async () => {
    const server = createServer();
    server.create.mockResolvedValueOnce(refused(400) as never);
    open(server);
    await userEvent.click(page.getByRole("button", { name: "New organization" }));
    const form = page.getByRole("dialog", { name: "New organization" });
    const submit = form.getByRole("button", { name: "Create organization" });
    await userEvent.fill(form.getByRole("textbox", { name: "Name" }), "Paris");
    await expect.element(submit).toBeEnabled();
    await userEvent.click(form.getByRole("button", { name: "Remove Ada" }));
    await expect.element(submit).toBeDisabled();

    await userEvent.click(form.getByRole("button", { name: "Choose administrators" }));
    const picker = page.getByRole("dialog", { name: "Choose people" });
    await userEvent.fill(picker.getByRole("searchbox", { name: "Search people" }), 'gr"');
    await userEvent.click(picker.getByRole("checkbox", { name: /Grace Hopper/ }));
    await userEvent.click(picker.getByRole("button", { name: "Done" }));
    await expect.element(picker).not.toBeInTheDocument();
    await userEvent.click(submit);

    await expect.element(form.getByRole("alert")).toMatchTextContent("The organization was not created");
    await expect.element(form.getByRole("button", { name: "Remove Grace Hopper" })).toBeVisible();
    await userEvent.click(submit);
    await expect.element(row("Paris")).toBeVisible();
    expect(server.create.mock.lastCall?.[0]).toMatchObject({ administratorIds: [grace.id] });

    // Only people who may sign in are offered, and the search text cannot leave its quotes.
    expect(listPeople.mock.lastCall?.[0].expression).toBe(
      String.raw`object.status == "ACTIVE" && (contains(object.username, "gr\"") || contains(object.firstName, "gr\"") || contains(object.lastName, "gr\""))`,
    );
  },
);

test.each([
  ["the System User", { ...ada, username: "system" }],
  ["a sign-in that reports no User identity", { ...ada, id: undefined }],
])(
  "no administrator is suggested to %s",
  {
    tags: [Features.Access, Features.Audit, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
    meta: { testcase: ["WORKSPACE-TC-0182:rzIVnCS-"], requirement: ["WORKSPACE-UI-0011"] },
  },
  async (_, viewer) => {
    open(createServer(), viewer);
    await userEvent.click(page.getByRole("button", { name: "New organization" }));
    const form = page.getByRole("dialog", { name: "New organization" });
    await userEvent.fill(form.getByRole("textbox", { name: "Name" }), "Paris");

    await expect.element(form.getByRole("button", { name: "Choose administrators" })).toBeVisible();
    await expect.element(form.getByRole("button", { name: /^Remove / })).not.toBeInTheDocument();
    await expect.element(form.getByRole("button", { name: "Create organization" })).toBeDisabled();
  },
);

test(
  "a rename shows at once and gives the focus back to the menu",
  {
    tags: [Features.Access, Features.Audit, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
    meta: { ...meta, testcase: ["WORKSPACE-TC-0171:GKrh0myS"] },
  },
  async () => {
    const server = open();
    await choose("Vietnam", "Rename");
    await userEvent.fill(dialog.getByRole("textbox", { name: "Name" }), "Việt Nam");
    await userEvent.click(dialog.getByRole("button", { name: "Save name" }));

    await expect.element(row("Việt Nam")).toBeVisible();
    await expect.element(menu("Việt Nam")).toHaveFocus();
    expect(server.rename).toHaveBeenCalledExactlyOnceWith({ id: vietnam.id, name: "Việt Nam" });
  },
);

test(
  "move offers only possible parents, and a refused one stays chosen until it succeeds",
  {
    tags: [Features.Access, Features.Audit, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
    meta: {
      ...meta,
      testcase: ["WORKSPACE-TC-0167:83pOReaW", "WORKSPACE-TC-0169:xwvsBOo9", "WORKSPACE-TC-0171:GKrh0myS"],
    },
  },
  async () => {
    const server = createServer();
    server.move.mockResolvedValueOnce(refused(409) as never);
    open(server);
    await choose("Acme", "Move");
    const parent = dialog.getByRole("combobox", { name: "Parent organization" });
    await expect.element(parent).toHaveTextContent("No parent");
    await userEvent.click(parent);

    await expect.poll(options).toEqual(["No parent", "Default"]);
    await userEvent.click(page.getByRole("option", { name: "Default" }));
    await userEvent.click(dialog.getByRole("button", { name: "Move organization" }));
    await expect.element(dialog.getByRole("alert")).toMatchTextContent("The organization was not moved");
    await expect.element(parent).toHaveTextContent("Default");

    await userEvent.click(dialog.getByRole("button", { name: "Move organization" }));
    await expect.element(row("Acme")).toMatchTextContent("in Default");
    expect(server.move.mock.lastCall?.[0]).toEqual({ id: acme.id, parentId: standard.id });
  },
);

test(
  "a parent that was archived meanwhile stays shown after the refusal",
  {
    tags: [Features.Access, Features.Audit, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
    meta: { ...meta, testcase: ["WORKSPACE-TC-0168:phUK3Mk7"] },
  },
  async () => {
    const server = createServer();
    await server.restore({ id: old.id });

    server.move.mockImplementationOnce(async () => {
      await server.archive({ id: old.id });

      return refused(409) as never;
    });

    open(server);
    await choose("Acme", "Move");
    const parent = dialog.getByRole("combobox", { name: "Parent organization" });
    await userEvent.click(parent);
    await userEvent.click(page.getByRole("option", { name: "Old" }));
    await userEvent.click(dialog.getByRole("button", { name: "Move organization" }));

    await expect.element(dialog.getByRole("alert")).toMatchTextContent("The chosen parent can no longer be used.");
    await expect.element(parent).toHaveTextContent("Old");
    await userEvent.click(parent);
    await expect.poll(options).toEqual(["No parent", "Default"]);
  },
);

test(
  "archive asks first and explains a refusal, and the default organization offers none",
  {
    tags: [Features.Access, Features.Audit, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
    meta: { ...meta, testcase: ["WORKSPACE-TC-0170:AhAGsPO4", "WORKSPACE-TC-0171:GKrh0myS"] },
  },
  async () => {
    const server = createServer();
    server.archive.mockResolvedValueOnce(refused(409) as never);
    open(server);
    await userEvent.click(menu("Default"));
    await expect.element(page.getByRole("button", { name: "Rename" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Archive" })).not.toBeInTheDocument();
    await userEvent.keyboard("{Escape}");

    await choose("Acme", "Archive");
    const question = page.getByRole("alertdialog");
    await expect.element(question).toMatchTextContent("become read-only");
    expect(server.archive).not.toHaveBeenCalled();
    await userEvent.click(question.getByRole("button", { name: "Archive organization" }));
    await expect.element(question.getByRole("alert")).toMatchTextContent("Archive or move the active organizations");
    await userEvent.click(question.getByRole("button", { name: "Cancel" }));

    await choose("Vietnam", "Archive");
    await userEvent.click(question.getByRole("button", { name: "Archive organization" }));
    await expect.element(row("Vietnam")).toMatchTextContent("Archived");
  },
);

test(
  "tickets open only from an organization in which the user has access",
  {
    tags: [Features.Access, Features.Audit, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
    meta: { ...meta, testcase: ["WORKSPACE-TC-0141:aqJoNLJV"] },
  },
  async () => {
    open();
    await userEvent.click(menu("Default"));
    await expect.element(page.getByRole("link", { name: "Open tickets" })).toBeVisible();
    await userEvent.keyboard("{Escape}");

    await userEvent.click(menu("Acme"));
    await expect.element(page.getByRole("button", { name: "Rename" })).toBeVisible();
    await expect.element(page.getByRole("link", { name: "Open tickets", exact: false })).not.toBeInTheDocument();
  },
);

test(
  "an archived organization can only be opened, read and restored",
  {
    tags: [Features.Access, Features.Audit, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
    meta: { ...meta, testcase: ["WORKSPACE-TC-0171:GKrh0myS"] },
  },
  async () => {
    open();
    await userEvent.click(menu("Old"));
    await expect.element(page.getByRole("link", { name: "Open tickets" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Rename" })).not.toBeInTheDocument();
    await expect.element(page.getByRole("button", { name: "Move" })).not.toBeInTheDocument();

    await userEvent.click(page.getByRole("button", { name: "Restore" }));
    await userEvent.click(page.getByRole("alertdialog").getByRole("button", { name: "Restore organization" }));
    await expect.element(row("Old")).toMatchTextContent("Active");
  },
);

test(
  "the history names who changed what, with parents as they are called now",
  {
    tags: [Features.Access, Features.Audit, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
    meta: { requirement: ["WORKSPACE-UI-0011", "AUDIT-FR-0015"], testcase: ["WORKSPACE-TC-0173:XKesMou-"] },
  },
  async () => {
    const server = createServer();
    const actor = { id: "jane", username: "jane", type: "USER" };
    const occurredAt = "2026-12-26T02:00:00Z";

    server.history.mockResolvedValue(
      ok(
        [
          {
            id: "moved",
            operation: "UPDATE",
            actor,
            occurredAt,
            changes: [{ field: "parentId", after: acme.id, sensitive: false }],
          },
          {
            id: "archived",
            operation: "UPDATE",
            actor,
            occurredAt,
            changes: [{ field: "status", before: "ACTIVE", after: "ARCHIVED", sensitive: false }],
          },
          {
            id: "renamed",
            operation: "UPDATE",
            actor: { id: "john", username: "john", type: "USER" },
            occurredAt: "2026-12-25T02:00:00Z",
            changes: [{ field: "name", before: "Hanoi", after: "Vietnam", sensitive: false }],
          },
        ],
        { pagination: { offset: { page: 1, pageSize: 10, totalItems: 3, totalPages: 1 } } },
      ),
    );

    open(server);
    await choose("Vietnam", "View history");

    await expect.element(dialog).toMatchTextContent("jane");
    await expect.element(dialog.getByText("Parent")).toBeVisible();
    await expect.element(dialog.getByText("None")).toBeVisible();
    await expect.element(dialog.getByText("Acme")).toBeVisible();
    await expect.element(dialog.getByText("Archived")).toBeVisible();
    await expect.element(dialog.getByText("Hanoi")).toBeVisible();

    const events = dialog
      .getByRole("listitem")
      .elements()
      .map((event) => event.textContent);

    // In the order of the server, which is newest first, each with its author and time.
    expect(events).toEqual([
      expect.stringContaining(`jane${occurredAt}`),
      expect.stringContaining(`jane${occurredAt}`),
      expect.stringContaining("john2026-12-25T02:00:00Z"),
    ]);

    expect(server.history.mock.calls.every(([input]) => input.id === vietnam.id)).toBe(true);
    expect(server.history.mock.lastCall?.[0]).toMatchObject({ page: 1 });
  },
);

const refusedChanges = { meta: { ...meta, testcase: ["WORKSPACE-TC-0167:83pOReaW"] } };

test(
  "a refused rename keeps the dialog and the name, and can be sent again",
  {
    ...refusedChanges,
    tags: [Features.Access, Features.Audit, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
  },
  async () => {
    const server = createServer();
    server.rename.mockResolvedValueOnce(refused(409) as never);
    open(server);
    await choose("Vietnam", "Rename");
    const name = dialog.getByRole("textbox", { name: "Name" });
    await userEvent.fill(name, "Hanoi");
    await userEvent.click(dialog.getByRole("button", { name: "Save name" }));

    await expect.element(dialog.getByRole("alert")).toBeVisible();
    await expect.element(name).toHaveValue("Hanoi");
    await userEvent.click(dialog.getByRole("button", { name: "Save name" }));
    await expect.element(row("Hanoi")).toBeVisible();
  },
);

test.each([
  ["archive", "Vietnam", "Archive", "Archive organization", "Archived"],
  ["restore", "Old", "Restore", "Restore organization", "Active"],
] as const)(
  "a refused %s keeps the question and can be sent again",
  {
    ...refusedChanges,
    tags: [Features.Access, Features.Audit, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
  },
  async (...values) => {
    const [change, name, action, confirm, status] = values;
    const server = createServer();
    server[change].mockResolvedValueOnce(refused(409) as never);
    open(server);
    await choose(name, action);
    const question = page.getByRole("alertdialog");
    await userEvent.click(question.getByRole("button", { name: confirm }));

    await expect.element(question.getByRole("alert")).toBeVisible();
    await userEvent.click(question.getByRole("button", { name: confirm }));
    await expect.element(question).not.toBeInTheDocument();
    await expect.element(row(name)).toMatchTextContent(status);
  },
);

test(
  "the actions of an organization work with the keyboard, and a closed dialog gives the focus back",
  {
    tags: [Features.Access, Features.Audit, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
    meta: { ...meta, testcase: ["WORKSPACE-TC-0175:SO_OMCsr"] },
  },
  async () => {
    open();
    await expect.element(menu("Vietnam")).toBeVisible();
    (menu("Vietnam").element() as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");
    const rename = page.getByRole("button", { name: "Rename" });
    await expect.element(rename).toBeVisible();
    (rename.element() as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");
    await expect.element(dialog.getByRole("textbox", { name: "Name" })).toBeVisible();

    await userEvent.keyboard("{Escape}");

    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    await expect.element(menu("Vietnam")).toHaveFocus();
  },
);

test(
  "a name refused for its characters stays in the dialog, and a saved name shows as it was stored",
  {
    tags: [Features.Access, Features.Audit, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
    meta: { requirement: ["WORKSPACE-UI-0011", "WORKSPACE-FR-0003"], testcase: ["WORKSPACE-TC-0205:LVv3My4j"] },
  },
  async () => {
    const server = createServer();
    const rename = server.rename.getMockImplementation()!;
    server.rename.mockResolvedValueOnce(refused(400) as never);
    server.rename.mockImplementationOnce((input) => rename({ ...input, name: "Acme Group" }));
    open(server);
    await choose("Acme", "Rename");
    const name = dialog.getByRole("textbox", { name: "Name" });
    const save = dialog.getByRole("button", { name: "Save name" });
    await userEvent.fill(name, "Acme\u200B  Group");
    await userEvent.click(save);

    await expect.element(dialog.getByRole("alert")).toMatchTextContent("rejected");
    await expect.element(dialog.getByRole("alert")).not.toMatchTextContent(/empty|required/i);
    await expect.element(name).toHaveValue("Acme\u200B  Group");

    await userEvent.fill(name, "Acme\u00A0 Group");
    await userEvent.click(save);

    await expect.element(row("Acme Group")).toBeVisible();
  },
);

test(
  "a refused new organization keeps every value, and a saved name shows as it was stored",
  {
    tags: [Features.Access, Features.Audit, Features.Organizations, Features.People, Features.Tickets, Browsers.Fine],
    meta: { requirement: ["WORKSPACE-UI-0011", "WORKSPACE-FR-0003"], testcase: ["WORKSPACE-TC-0213:uGbL7CMF"] },
  },
  async () => {
    const server = createServer();
    const create = server.create.getMockImplementation()!;
    server.create.mockResolvedValueOnce(refused(400) as never);
    server.create.mockImplementationOnce((input) => create({ ...input, name: "Paris Office" }));
    open(server);
    await userEvent.click(page.getByRole("button", { name: "New organization" }));
    const form = page.getByRole("dialog", { name: "New organization" });
    const name = form.getByRole("textbox", { name: "Name" });
    const key = form.getByRole("textbox", { name: "Key" });
    const submit = form.getByRole("button", { name: "Create organization" });
    await userEvent.fill(name, "Paris\u200B  Office");
    await userEvent.fill(key, "paris");
    await userEvent.click(submit);

    await expect.element(form.getByRole("alert")).toMatchTextContent("rejected");
    await expect.element(form.getByRole("alert")).not.toMatchTextContent(/empty|required/i);
    await expect.element(name).toHaveValue("Paris\u200B  Office");
    await expect.element(key).toHaveValue("paris");
    await expect.element(form.getByRole("button", { name: "Remove Ada" })).toBeVisible();

    await userEvent.fill(name, "Paris\u00A0 Office");
    await userEvent.click(submit);

    await expect.element(row("Paris Office")).toBeVisible();
  },
);
