import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { useEffect, useState, type ReactNode } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { AccessRuleList } from "#/features/authorization/AccessRuleList.tsx";
import { CreateAccessRule } from "#/features/authorization/CreateAccessRule.tsx";
import { WorkOrganizationContext } from "#/internal/runtime/organization/work-organization.ts";
import { AllowedUi } from "#/test/AllowedUi.tsx";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { searchServer, typeQuickly } from "#/test/search-server.ts";
import { AccessPlaceContext } from "../access-resource/access-place.ts";
import { AccessResourceDetail } from "../access-resource/AccessResourceDetail.tsx";
import { CreateAccessResource } from "../access-resource/CreateAccessResource.tsx";
import { EditAccessResource } from "../access-resource/EditAccessResource.tsx";
import { AccessResourceList } from "../access-resource/AccessResourceList.tsx";
import { OrganizationPeople } from "./OrganizationPeople.tsx";
import { PersonAccess } from "./PersonAccess.tsx";
import { Browsers, Features } from "../../../../../../test/tags";

const push = vi.hoisted(() => {
  // next/link reads build-time variables that only the Next.js compiler replaces.
  Object.assign(globalThis, { process: { env: {} } });

  return vi.fn();
});

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("#/internal/runtime/session/session-recovery.ts", () => ({ useSessionRecovery: () => () => false }));

afterEach(cleanup);

const meta = { requirement: ["AUTHORIZATION-FR-0018", "WORKSPACE-UI-0002"] };
const organizationId = "11111111-1111-4111-8111-111111111111";
const accessScope = { organizationId };
const inAcme = (path: string) => path.replace("/org/", "/org/acme/");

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

const refused = (status: number) => ({ ok: false, status });
const entry = (id: string, displayName: string) => ({ id, code: id, displayName });
const team = entry("team", "Support team");
const reader = entry("reader", "Reader");
const writer = entry("writer", "Writer");

const ada = {
  userId: "ada",
  username: "ada.l",
  displayName: "Ada Lovelace",
  engagements: [],
  groups: [team],
  roles: [writer],
};

const grace = { id: "grace", username: "grace", displayName: "Grace Hopper" };

const archivedNote = /^The organization is archived/;

const getReader = async () =>
  ok({ ...reader, roles: { assigned: [], inherited: [] }, statements: { assigned: [], inherited: [] } });

const held = {
  userId: "ada",
  groups: { assigned: [team], inherited: [] },
  roles: {
    assigned: [writer],
    inherited: [{ ...reader, via: [{ kind: "GROUP", id: "team", displayName: team.displayName }] }],
  },
};

/** Stands for the refresh that finds out that the Organization was archived while a page is open. */
let archive = () => {};

function Place({ children, archived }: { children: ReactNode; archived: boolean }) {
  const [readOnly, setReadOnly] = useState(archived);

  useEffect(() => {
    archive = () => setReadOnly(true);
  }, []);

  return (
    <WorkOrganizationContext value={{ id: organizationId, key: "acme", readOnly }}>
      <AccessPlaceContext value={{ organizationId, readOnly }}>
        <DialogScope>{children}</DialogScope>
      </AccessPlaceContext>
    </WorkOrganizationContext>
  );
}

function open(children: ReactNode, sdk: Record<string, unknown>, readOnly = false) {
  render(
    <IntlTestProvider>
      <AllowedUi>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          {/* The records of a person are refused unless a test serves them. */}
          <SDKProvider sdk={{ organizationPeople: { get: async () => refused(403) }, ...sdk } as never}>
            <Place archived={readOnly}>{children}</Place>
          </SDKProvider>
        </QueryClientProvider>
      </AllowedUi>
    </IntlTestProvider>,
  );
}

test(
  "people with access are listed with what they have, and one without access can be added",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { ...meta, testcase: ["ACCESS-TC-0171:Rls2XOQa"] },
  },
  async () => {
    const list = vi.fn(async (_input: object) => ok([ada]));

    open(<OrganizationPeople mayFindPeople />, {
      organizationPeople: { list },
      users: { list: async () => ok([grace]) },
    });

    const person = page.getByRole("row", { name: /Ada Lovelace/ });
    await expect.element(person).toMatchTextContent("ada.l——Support teamWriter");

    await expect
      .element(person.getByRole("link", { name: "Ada Lovelace" }))
      .toHaveAttribute("href", inAcme("/org/members/ada"));

    await userEvent.fill(page.getByRole("searchbox", { name: "Search people" }), " ada ");
    await expect.poll(() => list.mock.lastCall?.[0]).toEqual({ page: 1, pageSize: 20, search: "ada", accessScope });

    await userEvent.click(page.getByRole("button", { name: "Add person" }));
    await userEvent.click(page.getByRole("checkbox", { name: /Grace Hopper/ }));
    await userEvent.click(page.getByRole("button", { name: "Done" }));
    await expect.poll(() => push.mock.calls).toEqual([[inAcme("/org/members/grace")]]);
  },
);

/** 45 people: 25 have "li" in their name and make 2 pages, and one is Grace. */
const crowd = Array.from({ length: 45 }, (_, index) => {
  const name = index < 25 ? "Alice " + index : "Bob " + index;

  return { ...ada, userId: "u" + index, username: "u" + index, displayName: index === 44 ? "Grace" : name };
});

const crowdServer = () => searchServer(crowd, ({ displayName }) => displayName);
const later = async () => new Promise((resolve) => setTimeout(resolve, 400));

test(
  "[#807] people are searched once for quickly typed text, and only the latest text counts",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-UI-0006"], testcase: ["ACCESS-TC-0254:ZiEeEwm6"] },
  },
  async () => {
    const server = crowdServer();
    open(<OrganizationPeople mayFindPeople />, { organizationPeople: server });
    const field = page.getByRole("searchbox", { name: "Search people" });
    const change = (value: string) => fireEvent.change(field.element(), { target: { value } });
    const next = page.getByRole("button", { name: "Go to next page" });
    await expect.element(next).toBeVisible();
    const paging = server.hold();
    (next.element() as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");
    await expect.element(page.getByText("Searching…")).toBeInTheDocument();
    await expect.element(next).toHaveFocus();
    paging.answer();
    await expect.element(page.getByRole("link", { name: "Bob 25" })).toBeVisible();
    await expect.element(page.getByText("Searching…", { exact: false })).not.toBeInTheDocument();
    server.list.mockClear();

    typeQuickly(field.element(), "Alice");
    await expect.element(page.getByRole("link", { name: "Alice 0" })).toBeVisible();
    expect(server.asked()).toEqual([["Alice", 1]]);

    const held = server.hold();
    change("Bob");
    await vi.waitFor(() => expect(server.asked().at(-1)).toEqual(["Bob", 1]));
    held.resume();
    change("Grace");
    await expect.element(page.getByRole("link", { name: "Grace" })).toBeVisible();
    held.answer();
    await later();
    await expect.element(page.getByRole("link", { name: "Grace" })).toBeVisible();
    await expect.element(page.getByRole("link", { name: /Bob/ })).not.toBeInTheDocument();

    server.list.mockClear();
    change("");
    expect(server.asked()).toEqual([["", 1]]);
    await expect.element(page.getByRole("link", { name: "Alice 0" })).toBeVisible();
  },
);

test.each([
  ["people", "", /45 people/],
  ["nobody", "zzz", /No matching people/],
])(
  "[#807] while people are searched after %s were shown, the earlier answer does not pass for the new one",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-UI-0006"], testcase: ["ACCESS-TC-0255:YipjxQ5o"] },
  },
  async (_, before, shown) => {
    const server = crowdServer();
    open(<OrganizationPeople mayFindPeople />, { organizationPeople: server });
    const field = page.getByRole("searchbox", { name: "Search people" });
    await userEvent.fill(field, before);
    await expect.element(page.getByText(shown)).toBeVisible();

    const held = server.hold();
    await userEvent.fill(field, "Grace");
    await expect.element(page.getByRole("status").filter({ hasText: "Searching…" })).toBeInTheDocument();
    for (const earlier of [
      ...page.getByText(shown).elements(),
      ...page.getByRole("link", { name: /Alice/ }).elements(),
    ]) {
      expect(earlier.closest("[inert]")).not.toBeNull();
    }

    held.answer();
    await expect.element(page.getByRole("link", { name: "Grace" })).toBeVisible();
    expect(page.getByRole("link", { name: "Grace", exact: false }).element().closest("[inert]")).toBeNull();
    await expect.element(page.getByText("Searching…", { exact: false })).not.toBeInTheDocument();
  },
);

test(
  "nobody can be added in an archived organization",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { ...meta, testcase: ["ACCESS-TC-0171:Rls2XOQa"] },
  },
  async () => {
    open(<OrganizationPeople mayFindPeople />, { organizationPeople: { list: async () => ok([ada]) } }, true);

    await expect.element(page.getByRole("link", { name: "Ada Lovelace" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Add person", exact: false })).not.toBeInTheDocument();
  },
);

test(
  "only the changed part of what a person has is saved, after it was confirmed",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { ...meta, testcase: ["ACCESS-TC-0172:blBomAyV"] },
  },
  async () => {
    const update = vi.fn().mockResolvedValueOnce(refused(403)).mockResolvedValue(ok({}));

    open(<PersonAccess id="ada" userId="me" />, {
      grants: { get: async () => ok(held), list: async () => ok([ada]), update },
    });

    await expect.element(page.getByRole("heading", { name: "Ada Lovelace" })).toBeVisible();
    await userEvent.click(page.getByRole("button", { name: "Remove Support team" }));
    await userEvent.click(page.getByRole("button", { name: "Save changes" }));

    const confirmation = page.getByRole("dialog", { name: "Confirm changes" });
    await expect.element(confirmation).toMatchTextContent("Support team");
    await expect.element(confirmation).toMatchTextContent("1 inherited entry will be lost");
    await userEvent.click(confirmation.getByRole("button", { name: "Confirm and save" }));

    await expect
      .element(page.getByRole("alert"))
      .toMatchTextContent("You are not allowed to give or take this access.");

    expect(push).not.toHaveBeenCalled();

    await userEvent.click(page.getByRole("button", { name: "Save changes" }));
    await userEvent.click(confirmation.getByRole("button", { name: "Confirm and save" }));
    await expect.poll(() => push.mock.calls).toEqual([[inAcme("/org/members")]]);
    expect(update.mock.lastCall?.[0]).toEqual({ userId: "ada", accessScope, groupIds: [] });
  },
);

test.each([
  ["your own access", "ada", false, true],
  ["access in an archived organization", "me", true, false],
])(
  "%s can be read but not changed",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { ...meta, testcase: ["ACCESS-TC-0173:bJB3ckDQ"] },
  },
  async (_, userId, readOnly, own) => {
    open(
      <PersonAccess id="ada" userId={userId} />,
      { grants: { get: async () => ok(held), list: async () => ok([ada]) } },
      readOnly,
    );

    await expect.element(page.getByText("Reader")).toBeVisible();
    expect(page.getByText("You cannot change your own access.").elements()).toHaveLength(own ? 1 : 0);
    await expect.element(page.getByRole("button", { name: "Save changes", exact: false })).not.toBeInTheDocument();
    await expect.element(page.getByRole("button", { name: /^Remove/ })).not.toBeInTheDocument();
  },
);

test(
  "a person whose name is not known is still shown, and a missing one is not confirmed",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { ...meta, testcase: ["ACCESS-TC-0174:JLj5EM_g"] },
  },
  async () => {
    const get = vi.fn().mockResolvedValue(ok({ ...held, groups: { assigned: [], inherited: [] } }));
    const sdk = { grants: { get, list: async () => ok([]) }, users: { get: async () => refused(403) } };
    open(<PersonAccess id="ada" userId="me" />, sdk);
    await expect.element(page.getByRole("heading", { name: "Unknown person" })).toBeVisible();
    cleanup();

    // The list only supplies the name, so a viewer who may not list is not refused the whole page.
    open(<PersonAccess id="ada" userId="me" />, {
      grants: { get, list: async () => refused(403) },
      users: { get: async () => ok({ username: "ada.l", displayName: "Ada Lovelace" }) },
    });

    await expect.element(page.getByRole("heading", { name: "Ada Lovelace" })).toBeVisible();
    cleanup();

    get.mockResolvedValue(refused(404));
    open(<PersonAccess id="ada" userId="me" />, sdk);
    await expect.element(page.getByRole("alert")).toMatchTextContent("This access is not available");
  },
);

test(
  "groups of an organization link to their own pages, and an archived one offers no change",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { ...meta, testcase: ["ACCESS-TC-0173:bJB3ckDQ"] },
  },
  async () => {
    const sdk = {
      groups: { list: async () => ok([team]) },
      roles: {
        get: async () =>
          ok({ ...reader, roles: { assigned: [], inherited: [] }, statements: { assigned: [], inherited: [] } }),
      },
    };

    open(<AccessResourceList kind="groups" />, sdk);
    await expect.element(page.getByRole("heading", { name: "Groups" })).toBeVisible();

    await expect
      .element(page.getByRole("link", { name: "Support team" }))
      .toHaveAttribute("href", inAcme("/org/groups/team"));

    await expect
      .element(page.getByRole("link", { name: "Add group" }))
      .toHaveAttribute("href", inAcme("/org/groups/new"));

    cleanup();

    open(
      <>
        <AccessResourceList kind="groups" />
        <AccessResourceDetail kind="roles" id="reader" />
      </>,
      sdk,
      true,
    );

    await expect.element(page.getByRole("link", { name: "Support team" })).toBeVisible();
    await expect.element(page.getByRole("article", { name: "Role details" })).toBeVisible();
    await expect.element(page.getByRole("link", { name: /^(Add group|Edit)$/ })).not.toBeInTheDocument();
    await expect.element(page.getByRole("button", { name: "Delete", exact: false })).not.toBeInTheDocument();
    await expect.element(page.getByRole("checkbox", { name: "Select Support team" })).toBeDisabled();
  },
);

test(
  "an access rule is added to the organization, and a refused one keeps every value",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { testcase: ["ACCESS-TC-0175:v7zpWiN2"], requirement: ["AUTHORIZATION-FR-0018", "AUTHORIZATION-BR-0030"] },
  },
  async () => {
    const create = vi
      .fn()
      .mockResolvedValueOnce(refused(409))
      .mockResolvedValue(ok({ id: "rule" }));

    open(<CreateAccessRule />, { statements: { create } });
    const add = page.getByRole("button", { name: "Add access rule" });
    await expect.element(add).toBeDisabled();

    await userEvent.fill(page.getByRole("textbox", { name: "Code *" }), "ticket_read");
    await userEvent.fill(page.getByRole("textbox", { name: "API path" }), "/api/v0/tickets");
    await userEvent.fill(page.getByRole("textbox", { name: "Condition" }), "return true;");
    await userEvent.click(add);

    await expect.element(page.getByRole("alert")).toMatchTextContent("Another access rule already has this code.");
    await expect.element(page.getByRole("textbox", { name: "Code *" })).toHaveValue("ticket_read");
    await userEvent.fill(page.getByRole("textbox", { name: "Code *" }), " ticket_read_all ");
    await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
    await userEvent.click(add);

    await expect.poll(() => push.mock.calls).toEqual([[inAcme("/org/access-rules")]]);

    expect(create.mock.lastCall?.[0]).toEqual({
      code: "ticket_read_all",
      effect: "allow",
      scope: "request",
      target: { api: { method: "GET", path: "/api/v0/tickets" } },
      policy: "return true;",
    });
  },
);

const rule = (code: string, scope: string, target: object) => ({ id: code, code, effect: "ALLOW", scope, target });

const ruleRow = (name: string) => page.getByRole("row", { name: new RegExp(name) });

const parts = {
  resources: async () =>
    ok({
      manifestVersion: "v1",
      resources: [{ id: "tickets.page", label: "Tickets page", context: "organization" }],
      families: [{ id: "tickets.detail.custom-fields", label: "Fields of a Ticket", context: "organization" }],
    }),
};

test(
  "a UI rule is added with a picked part or a typed pattern, and a refused one keeps every value",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { testcase: ["ACCESS-TC-0184:OIqDDWE_"], requirement: ["AUTHORIZATION-FR-0021", "AUTHORIZATION-UI-0006"] },
  },
  async () => {
    const create = vi
      .fn()
      .mockResolvedValueOnce(refused(422))
      .mockResolvedValue(ok({ id: "rule" }));

    open(<CreateAccessRule />, { statements: { create }, uiAccess: parts });
    await userEvent.fill(page.getByRole("textbox", { name: "Code *" }), "hide_tickets");
    await userEvent.click(page.getByRole("combobox", { name: "Scope" }));
    await userEvent.click(page.getByRole("option", { name: "UI" }));
    await expect.element(page.getByRole("textbox", { name: "API path", exact: false })).not.toBeInTheDocument();
    await userEvent.fill(page.getByRole("textbox", { name: "Condition" }), "return true;");
    const add = page.getByRole("button", { name: "Add access rule" });
    await expect.element(add).toBeDisabled();

    await userEvent.click(page.getByRole("combobox", { name: "Part" }));
    await userEvent.fill(page.getByRole("combobox", { name: "Search parts" }), "fields of");

    await expect
      .element(page.getByRole("option", { name: "Fields of a Ticket · tickets.detail.custom-fields.*" }))
      .toBeVisible();

    await userEvent.fill(page.getByRole("combobox", { name: "Search parts" }), "tickets.pa");
    await userEvent.click(page.getByRole("option", { name: "Tickets page · tickets.page" }));
    const resource = page.getByRole("textbox", { name: "Resource" });
    await expect.element(resource).toHaveValue("tickets.page");
    await userEvent.click(add);

    await expect.element(page.getByRole("alert")).toBeVisible();
    await expect.element(page.getByRole("textbox", { name: "Code *" })).toHaveValue("hide_tickets");
    await expect.element(resource).toHaveValue("tickets.page");
    await userEvent.fill(resource, "tickets.*");
    await userEvent.click(add);

    await expect.poll(() => push.mock.calls).toEqual([[inAcme("/org/access-rules")]]);

    expect(create.mock.lastCall?.[0]).toEqual({
      code: "hide_tickets",
      effect: "allow",
      scope: "ui",
      target: { ui: { resource: "tickets.*" } },
      policy: "return true;",
    });
  },
);

test(
  "the rules list shows what each rule targets and marks a UI target that matches nothing",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-FR-0021"] },
  },
  async () => {
    const sdk = {
      statements: {
        list: async () =>
          ok([
            rule("read_tickets", "REQUEST", { api: { method: "GET", path: "/api/v0/tickets" } }),
            rule("show_tickets", "UI", { ui: { resource: "tickets.page", matches: true } }),
            rule("show_gone", "UI", { ui: { resource: "gone.page", matches: false } }),
          ]),
      },
      statementPlayground: { operations: async () => refused(403) },
    };

    open(<AccessRuleList />, sdk);
    await expect.element(ruleRow("read_tickets")).toMatchTextContent("GET /api/v0/tickets");
    await expect.element(ruleRow("show_tickets")).toMatchTextContent("tickets.page");
    await expect.element(ruleRow("show_tickets")).not.toMatchTextContent("Matches nothing");
    await expect.element(ruleRow("show_gone")).toMatchTextContent("gone.pageMatches nothing");
  },
);

test(
  "a refused access rule keeps what was entered when the organization turns out to be archived",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { testcase: ["ACCESS-TC-0165:VSIinBkO"], requirement: ["AUTHORIZATION-UI-0006", "WORKSPACE-FR-0004"] },
  },
  async () => {
    open(<CreateAccessRule />, { statements: { create: async () => refused(403) } });
    await userEvent.fill(page.getByRole("textbox", { name: "Code *" }), "ticket_read");
    await userEvent.fill(page.getByRole("textbox", { name: "API path" }), "/api/v0/tickets");
    await userEvent.fill(page.getByRole("textbox", { name: "Condition" }), "return true;");
    await userEvent.click(page.getByRole("button", { name: "Add access rule" }));
    await expect.element(page.getByRole("alert").first()).toBeVisible();

    archive();

    await expect.element(page.getByText(archivedNote)).toBeVisible();
    await expect.element(page.getByRole("textbox", { name: "Code *" })).toHaveValue("ticket_read");
    await expect.element(page.getByRole("button", { name: "Add access rule" })).toBeDisabled();
  },
);

test(
  "a refused new group keeps what was entered when the organization turns out to be archived",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { testcase: ["ACCESS-TC-0165:VSIinBkO"], requirement: ["AUTHORIZATION-UI-0006", "WORKSPACE-FR-0004"] },
  },
  async () => {
    open(<CreateAccessResource kind="groups" />, { groups: { create: async () => refused(403) } });
    await userEvent.fill(page.getByRole("textbox", { name: "Name *" }), "Late group");
    await userEvent.fill(page.getByRole("textbox", { name: "Code *" }), "late_group");
    await userEvent.click(page.getByRole("button", { name: "Add group" }));
    await expect.element(page.getByText("Unable to add group")).toBeVisible();

    archive();

    await expect.element(page.getByText(archivedNote)).toBeVisible();
    await expect.element(page.getByRole("textbox", { name: "Name *" })).toHaveValue("Late group");
    await expect.element(page.getByRole("button", { name: "Add group" })).toBeDisabled();
  },
);

test(
  "a refused edit of a role keeps what was entered when the organization turns out to be archived",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { testcase: ["ACCESS-TC-0165:VSIinBkO"], requirement: ["AUTHORIZATION-UI-0006", "WORKSPACE-FR-0004"] },
  },
  async () => {
    const roles = { get: getReader, update: async () => refused(403) };
    open(<EditAccessResource kind="roles" id="reader" />, { roles });
    await userEvent.fill(page.getByRole("textbox", { name: "Name *" }), "Readers");
    await userEvent.click(page.getByRole("button", { name: "Save changes" }));
    await userEvent.click(page.getByRole("dialog").getByRole("button", { name: "Confirm and save" }));
    await expect.element(page.getByRole("alert")).toBeVisible();

    archive();

    await expect.element(page.getByText(archivedNote)).toBeVisible();
    await expect.element(page.getByRole("textbox", { name: "Name *" })).toHaveValue("Readers");
    await expect.element(page.getByRole("button", { name: "Save changes" })).toBeDisabled();
  },
);

test.each([
  ["Group", <CreateAccessResource key="groups" kind="groups" />],
  ["Role", <CreateAccessResource key="roles" kind="roles" />],
  ["access rule", <CreateAccessRule key="rules" />],
])(
  "the address for a new %s of an archived organization offers no way to add one",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { testcase: ["ACCESS-TC-0166:Q0StBkwG"], requirement: ["AUTHORIZATION-UI-0006", "WORKSPACE-FR-0004"] },
  },
  async (_, screen) => {
    open(screen, {}, true);

    await expect.element(page.getByText(archivedNote)).toBeVisible();
    await expect.element(page.getByRole("textbox")).not.toBeInTheDocument();
    await expect.element(page.getByRole("button")).not.toBeInTheDocument();
  },
);

test(
  "a change while an access rule is being saved keeps the running save and its answer",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { testcase: ["ACCESS-TC-0168:5tgnjRhn"], requirement: ["AUTHORIZATION-UI-0006"] },
  },
  async () => {
    const answer = Promise.withResolvers<unknown>();

    const create = vi
      .fn()
      .mockReturnValueOnce(answer.promise)
      .mockResolvedValue(ok({ id: "rule" }));

    open(<CreateAccessRule />, { statements: { create } });
    await userEvent.fill(page.getByRole("textbox", { name: "Code *" }), "ticket_read");
    await userEvent.fill(page.getByRole("textbox", { name: "API path" }), "/api/v0/tickets");
    const condition = page.getByRole("textbox", { name: "Condition" });
    await userEvent.fill(condition, "return true;");
    await userEvent.click(page.getByRole("button", { name: "Add access rule" }));
    await expect.element(page.getByRole("button", { name: /Adding/ })).toBeDisabled();

    await userEvent.fill(condition, "return false;");
    await expect.element(page.getByRole("button", { name: /Adding/ })).toBeDisabled();
    expect(create).toHaveBeenCalledOnce();

    // The refusal arrives, and what is shown is what the next attempt sends.
    answer.resolve(refused(409));
    await expect.element(page.getByRole("alert")).toMatchTextContent("Another access rule already has this code.");
    await expect.element(condition).toHaveTextContent("return false;");
    await userEvent.click(page.getByRole("button", { name: "Add access rule" }));

    await expect.poll(() => push.mock.calls).toEqual([[inAcme("/org/access-rules")]]);
    expect(create.mock.lastCall?.[0]).toMatchObject({ policy: "return false;" });
  },
);

test(
  "the rules of an organization offer the playground only to those who may use it",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { ...meta, testcase: ["ACCESS-TC-0176:myeBzrHF"] },
  },
  async () => {
    const sdk = {
      statements: { list: async () => ok([{ id: "s", code: "ticket_read", effect: "ALLOW", scope: "REQUEST" }]) },
      statementPlayground: { operations: async () => refused(403) },
    };

    open(<AccessRuleList />, sdk);
    await expect.element(page.getByText("ticket_read")).toBeVisible();

    await expect
      .element(page.getByRole("link", { name: "Add access rule" }))
      .toHaveAttribute("href", inAcme("/org/access-rules/new"));

    await expect
      .element(page.getByRole("link", { name: "Statement playground", exact: false }))
      .not.toBeInTheDocument();
  },
);

test(
  "the rules of an organization offer the playground to a user who may use it",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-UI-0006"], testcase: ["ACCESS-TC-0163:s2JRlS4f"] },
  },
  async () => {
    const sdk = {
      statements: { list: async () => ok([]) },
      statementPlayground: { operations: async () => ok({ operations: [] }) },
    };

    open(<AccessRuleList />, sdk);

    await expect.element(page.getByRole("link", { name: "Statement playground" })).toBeVisible();
  },
);
