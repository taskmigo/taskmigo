import { focusManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, test, vi, onTestFinished } from "vitest";
import { page, userEvent, type Locator } from "vitest/browser";
import { AclLogDetail } from "#/features/authorization/log/AclLogDetail.tsx";
import { AccessRuleList } from "#/features/authorization/AccessRuleList.tsx";
import { StatementPlayground } from "#/features/authorization/playground/StatementPlayground.tsx";
import { ConfigurationView } from "#/features/configuration/ConfigurationView.tsx";
import { AccessPlaceContext } from "#/features/identity/access-resource/access-place.ts";
import { AccessResourceDetail } from "#/features/identity/access-resource/AccessResourceDetail.tsx";
import { AccessResourceList } from "#/features/identity/access-resource/AccessResourceList.tsx";
import { OrganizationPeople } from "#/features/identity/organization-access/OrganizationPeople.tsx";
import { PersonAccess } from "#/features/identity/organization-access/PersonAccess.tsx";
import { PeopleList } from "#/features/identity/PeopleList.tsx";
import { PersonDetail } from "#/features/identity/PersonDetail.tsx";
import { OrganizationList } from "#/features/organization/OrganizationList.tsx";
import { TicketFieldDetails } from "#/features/ticketing/ticket-fields/TicketFieldDetails.tsx";
import { TicketFieldsManagement } from "#/features/ticketing/ticket-fields/TicketFieldsManagement.tsx";
import { TicketTypeDetails } from "#/features/ticketing/ticket-types/TicketTypeDetails.tsx";
import { TicketTypesManagement } from "#/features/ticketing/ticket-types/TicketTypesManagement.tsx";
import { UIAccessProvider } from "#/internal/shared/ui-access/UiAccessProvider.tsx";
import { UI_MANIFEST_VERSION, type UIResourceId } from "#/internal/shared/ui-access/ui-resources.generated.ts";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { Browsers, Features } from "../../../../test/tags";

const server = vi.hoisted(() => {
  // next/link reads build-time variables that only the Next.js compiler replaces.
  Object.assign(globalThis, { process: { env: {} } });

  return { allowed: [] as string[], answers: new Map<string, unknown>(), calls: [] as string[] };
});

/** A value of the SDK for any name, but not one that makes it look like a promise. */
const anyName = vi.hoisted(
  () => (value: (name: string) => unknown) =>
    new Proxy({}, { get: (_, name) => (typeof name === "string" && name !== "then" ? value(name) : undefined) }),
);

const sdk = vi.hoisted(() => {
  return anyName((service) =>
    anyName((method) => () => {
      if (service === "uiAccess") {
        return Promise.resolve({
          ok: true,
          value: { success: true, data: { manifestVersion: server.answers.get("version"), allowed: server.allowed } },
        });
      }

      server.calls.push(`${service}.${method}`);

      return Promise.resolve(server.answers.get(`${service}.${method}`) ?? new Promise(() => {}));
    }),
  );
});

vi.mock("#/internal/runtime/connection/SdkConnectionProvider.tsx", () => ({
  useConnection: () => ({ status: "ready", sdk }),
}));

vi.mock("#/internal/runtime/session/session-recovery.ts", () => ({
  useSessionRecovery: () => () => false,
  recoverExpiredSession: () => false,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/overview",
  useSearchParams: () => new URLSearchParams(),
}));

afterEach(() => {
  cleanup();
  focusManager.setFocused(undefined);
  server.answers.clear();
  server.calls.length = 0;
});

const organizationId = "11111111-1111-4111-8111-111111111111";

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

const person = {
  id: "ada",
  username: "ada.l",
  displayName: "Ada Lovelace",
  firstName: "Ada",
  lastName: "Lovelace",
  emails: ["ada@example.test"],
  status: "ACTIVE",
  groups: { assigned: [], inherited: [] },
  roles: { assigned: [], inherited: [] },
};

const resource = {
  id: "engineering",
  code: "ENG",
  displayName: "Engineering",
  description: "Builds the product",
  managed: false,
  groups: { assigned: [], inherited: [] },
  roles: { assigned: [], inherited: [] },
  statements: { assigned: [], inherited: [] },
};

const organization = { id: organizationId, key: "acme", name: "Acme", status: "ACTIVE" };

const ticketType = {
  id: "t1",
  key: "incident",
  name: "Incident",
  status: "ACTIVE",
  color: "oklch(0.6 0.1 250)",
  icon: "BUG",
  currentTemplate: { id: "v1", version: 1, status: "ACTIVE", fields: [] },
};

const field = {
  id: "f1",
  key: "severity",
  labels: { en: "Severity" },
  dataType: "STRING",
  status: "ACTIVE",
  operators: [],
  sortable: true,
  nullable: true,
};

const logEntry = {
  id: "log-1",
  occurredAt: "2026-12-20T10:00:00Z",
  method: "GET",
  path: "/api/v0/users",
  status: 200,
  allowed: true,
  actorUsername: "ada.l",
};

const button = (name: string | RegExp, options?: { exact: boolean }) => page.getByRole("button", { name, ...options });
const link = (name: string | RegExp, options?: { exact: boolean }) => page.getByRole("link", { name, ...options });
const heading = (name: string, options?: { exact: boolean }) => page.getByRole("heading", { name, ...options });
const shownText = (name: string, options?: { exact: boolean }) => page.getByText(name, options).first();

interface Control {
  locator: () => Locator;
  /** Opens what holds the control, such as a row menu. */
  reveal?: () => Promise<void>;
}

interface Screen {
  name: string;
  content: ReactNode;
  answers: Record<string, unknown>;
  /** The page and its sections: what is allowed besides the action under test. */
  parts: UIResourceId[];
  /** Shows that the data was read. */
  ready: () => Locator;
  /** Parts that change data, and where each shows. */
  actions: Partial<Record<UIResourceId, Control>>;
}

function show(screen: Pick<Screen, "content" | "answers">, allowed: readonly string[]) {
  server.allowed = [...allowed];
  server.answers.set("version", UI_MANIFEST_VERSION);
  for (const [method, answer] of Object.entries(screen.answers)) {
    server.answers.set(method, answer);
  }

  render(
    <IntlTestProvider>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <SDKProvider sdk={sdk as never}>
          <UIAccessProvider organizationId={organizationId} settled>
            <DialogScope>{screen.content}</DialogScope>
          </UIAccessProvider>
        </SDKProvider>
      </QueryClientProvider>
    </IntlTestProvider>,
  );
}

const inOrganization = (content: ReactNode) => (
  <AccessPlaceContext value={{ organizationId, readOnly: false }}>{content}</AccessPlaceContext>
);

/** The list and the page of one kind of Group or Role, of the Instance or of the Organization. */
function accessResourceScreens(kind: "groups" | "roles", place: "instance" | "organization"): Screen[] {
  const area = place === "instance" ? kind : (`organization-${kind}` as const);
  const noun = kind === "groups" ? "group" : "role";
  const wrap = (content: ReactNode) => (place === "instance" ? content : inOrganization(content));

  return [
    {
      name: `${area} list`,
      content: wrap(<AccessResourceList kind={kind} />),
      answers: { [`${kind}.list`]: ok([resource]) },
      parts: [`${area}.page`],
      ready: () => shownText("Engineering"),
      actions: {
        [`${area}.actions.create`]: { locator: () => link(`Add ${noun}`) },
        [`${area}.actions.delete`]: { locator: () => page.getByRole("checkbox", { name: "Select all on this page" }) },
      },
    },
    {
      name: `${area} detail`,
      content: wrap(<AccessResourceDetail kind={kind} id="engineering" />),
      answers: { [`${kind}.get`]: ok(resource) },
      parts: [`${area}.page`, `${area}.detail.details`, `${area}.detail.access`],
      ready: () => heading("Engineering"),
      actions: { [`${area}.actions.edit`]: { locator: () => link("Edit") } },
    },
  ];
}

const openMenu = async () => userEvent.click(button("Actions for Acme"));

const screens: Screen[] = [
  {
    name: "people list",
    content: <PeopleList userId="someone" />,
    answers: { "users.list": ok([person]) },
    parts: ["people.page"],
    ready: () => shownText("Ada Lovelace"),
    actions: {
      "people.actions.create": { locator: () => link("Add user") },
      "people.actions.delete": { locator: () => button("Delete") },
    },
  },
  {
    name: "person detail",
    content: <PersonDetail id="ada" userId="grace" />,
    answers: {
      "users.get": ok(person),
      "users.passwordPermission": ok({ allowed: true }),
      "users.effectiveStatements": ok([]),
    },
    parts: ["people.page", "people.detail.profile", "people.detail.fields.display-name", "people.detail.access"],
    ready: () => heading("Ada Lovelace"),
    actions: {
      "people.actions.set-password": { locator: () => button("Set password") },
      "people.actions.edit": { locator: () => link("Edit") },
    },
  },
  ...accessResourceScreens("groups", "instance"),
  ...accessResourceScreens("roles", "instance"),
  ...accessResourceScreens("groups", "organization"),
  ...accessResourceScreens("roles", "organization"),
  {
    name: "people of an organization",
    content: inOrganization(<OrganizationPeople mayFindPeople />),
    answers: {
      "organizationPeople.list": ok([
        { userId: "ada", displayName: "Ada Lovelace", engagements: [], groups: [], roles: [] },
      ]),
    },
    parts: ["organization-people.page"],
    ready: () => shownText("Ada Lovelace"),
    // Changing access, memberships or engagements each leads to a person who is added.
    actions: {},
  },
  {
    name: "access of a person",
    content: inOrganization(<PersonAccess id="ada" userId="someone" />),
    answers: {
      "grants.get": ok({ groups: { assigned: [], inherited: [] }, roles: { assigned: [], inherited: [] } }),
      "grants.list": ok([{ userId: "ada", displayName: "Ada Lovelace", groups: [], roles: [] }]),
      "organizationPeople.get": ok({
        userId: "ada",
        username: "ada",
        displayName: "Ada Lovelace",
        memberships: [],
        engagements: [],
      }),
    },
    parts: [
      "organization-people.page",
      "organization-people.detail.access",
      "organization-people.detail.memberships",
      "organization-people.detail.engagements",
    ],
    ready: () => heading("Ada Lovelace"),
    actions: {
      "organization-people.actions.edit": { locator: () => button("Save changes") },
      "organization-people.actions.manage-memberships": { locator: () => button("Add membership") },
      "organization-people.actions.manage-engagements": { locator: () => button("Add engagement") },
    },
  },
  {
    name: "access rules",
    content: <AccessRuleList />,
    answers: { "statements.list": ok([]), "statementPlayground.operations": ok([]) },
    parts: ["access-rules.page"],
    ready: () => heading("Access rules"),
    actions: {},
  },
  {
    name: "organization access rules",
    content: inOrganization(<AccessRuleList />),
    answers: { "statements.list": ok([]) },
    parts: ["organization-rules.page"],
    ready: () => heading("Organization access rules"),
    actions: { "organization-rules.actions.create": { locator: () => link("Add access rule") } },
  },
  {
    name: "organizations",
    content: <OrganizationList viewer={{ id: "someone", username: "ada", name: "Ada" }} />,
    answers: { "organizations.list": ok([organization]), "organizations.available": ok([organization]) },
    parts: ["organizations.page"],
    ready: () => shownText("Acme"),
    actions: {
      "organizations.actions.create": { locator: () => button("New organization") },
      "organizations.actions.rename": { locator: () => button("Rename"), reveal: openMenu },
      "organizations.actions.move": { locator: () => button("Move"), reveal: openMenu },
      "organizations.actions.archive": { locator: () => button("Archive"), reveal: openMenu },
    },
  },
  {
    name: "archived organizations",
    content: <OrganizationList viewer={{ id: "someone", username: "ada", name: "Ada" }} />,
    answers: {
      "organizations.list": ok([{ ...organization, status: "ARCHIVED" }]),
      "organizations.available": ok([]),
    },
    parts: ["organizations.page", "organizations.detail.history"],
    ready: () => shownText("Acme"),
    actions: {
      "organizations.actions.restore": { locator: () => button("Restore"), reveal: openMenu },
    },
  },
  {
    name: "configuration",
    content: <ConfigurationView />,
    answers: {
      "configuration.get": ok({ retention: { user: "Not configured" } }),
      "configuration.getCommentRetention": ok({ days: 30 }),
    },
    parts: ["configuration.page", "configuration.detail.comment-retention"],
    ready: () => shownText("Applies to comments deleted from now on. After that time the content is removed for good."),
    actions: { "configuration.actions.change-comment-retention": { locator: () => button("Save") } },
  },
  {
    name: "ticket types list",
    content: <TicketTypesManagement />,
    answers: { "ticketTypes.list": ok([ticketType]) },
    parts: ["ticket-types.page"],
    ready: () => shownText("Incident"),
    actions: { "ticket-types.actions.create": { locator: () => button("Create ticket type") } },
  },
  {
    name: "ticket type detail",
    content: <TicketTypeDetails id="t1" />,
    answers: {
      "ticketTypes.get": ok(ticketType),
      "ticketTypes.listTemplates": ok([{ id: "v1", version: 1, status: "ACTIVE" }]),
      "ticketTypes.getTemplate": ok({ id: "v1", version: 1, status: "ACTIVE", fields: [] }),
    },
    parts: ["ticket-types.page", "ticket-types.detail.general", "ticket-types.detail.templates"],
    ready: () => heading("Incident"),
    actions: {
      "ticket-types.actions.edit": { locator: () => button("Save appearance") },
      "ticket-types.actions.create-template-version": {
        locator: () => button("Create new version"),
        reveal: async () => userEvent.click(page.getByRole("tab", { name: "Templates" })),
      },
    },
  },
  {
    name: "ticket fields list",
    content: <TicketFieldsManagement />,
    answers: { "ticketFields.list": ok([field]) },
    parts: ["ticket-fields.page"],
    ready: () => shownText("Severity"),
    actions: { "ticket-fields.actions.create": { locator: () => button("Create ticket field") } },
  },
  {
    name: "ticket field detail",
    content: <TicketFieldDetails id="f1" />,
    answers: { "ticketFields.get": { ok: true, value: field } },
    parts: ["ticket-fields.page", "ticket-fields.detail.properties"],
    ready: () => shownText("severity"),
    actions: {
      "ticket-fields.actions.edit": { locator: () => button("Save changes") },
      "ticket-fields.actions.archive": { locator: () => button("Archive ticket field") },
    },
  },
];

const tab = (name: string, options?: { exact: boolean }) => page.getByRole("tab", { name, ...options });

async function expectAbsent(control: Control) {
  await control.reveal?.();
  await expect.element(control.locator()).not.toBeInTheDocument();
  if (control.reveal) {
    await userEvent.keyboard("{Escape}");
  }
}

async function expectShown(control: Control) {
  await control.reveal?.();
  await expect.element(control.locator()).toBeInTheDocument();
  if (control.reveal) {
    await userEvent.keyboard("{Escape}");
  }
}

describe(
  "actions that change data",
  {
    tags: [Features.Access, Features.Organizations, Features.Tickets, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-BR-0039", "AUTHORIZATION-FR-0022"] },
  },
  () => {
    test.each(screens)(
      "$name offers no change with only its page allowed",
      { meta: { testcase: ["ACCESS-TC-0204:y_QJUgA2"] } },
      async (screen) => {
        show(screen, [screen.parts[0]!]);
        // Sections of the page are hidden too, so only the controls of the page itself can be there.
        await expect.poll(() => server.calls.length).toBeGreaterThan(0);

        for (const control of Object.values(screen.actions)) {
          if (!control.reveal) {
            await expect.element(control.locator()).not.toBeInTheDocument();
          }
        }
      },
    );

    test.each(screens)(
      "$name shows exactly the allowed action",
      { meta: { testcase: ["ACCESS-TC-0204:y_QJUgA2"] } },
      async (screen) => {
        const actions = Object.entries(screen.actions) as [UIResourceId, Control][];

        for (const [allowed] of [[undefined], ...actions]) {
          show(screen, allowed ? [...screen.parts, allowed] : screen.parts);
          await expect.element(screen.ready()).toBeVisible();

          for (const [id, control] of actions) {
            // The same control may belong to two actions, such as adding and changing the access of a person.
            await (id === allowed ? expectShown(control) : expectAbsent(control));
          }
          cleanup();
        }
      },
    );
  },
);

test(
  "an action of the Instance shows nothing on the page of an Organization, and the other way round",
  {
    tags: [Features.Access, Features.Organizations, Features.Tickets, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-FR-0022"], testcase: ["ACCESS-TC-0220:VRyV1Asu"] },
  },
  async () => {
    show(
      { content: inOrganization(<AccessResourceList kind="groups" />), answers: { "groups.list": ok([resource]) } },
      ["organization-groups.page", "groups.actions.create", "groups.actions.delete"],
    );

    await expect.element(shownText("Engineering")).toBeVisible();
    await expect.element(link("Add group", { exact: false })).not.toBeInTheDocument();
    await expect.element(page.getByRole("checkbox")).not.toBeInTheDocument();
    cleanup();

    show({ content: <AccessResourceList kind="groups" />, answers: { "groups.list": ok([resource]) } }, [
      "groups.page",
      "organization-groups.actions.create",
      "organization-groups.actions.delete",
    ]);

    await expect.element(shownText("Engineering")).toBeVisible();
    await expect.element(link("Add group", { exact: false })).not.toBeInTheDocument();
    await expect.element(page.getByRole("checkbox")).not.toBeInTheDocument();
    cleanup();

    // The page of a Group is one component for both places, and each place has its own parts.
    for (const place of ["groups", "organization-groups"] as const) {
      const other = place === "groups" ? "organization-groups" : "groups";
      const detail = <AccessResourceDetail kind="groups" id="engineering" />;

      show({ content: place === "groups" ? detail : inOrganization(detail), answers: { "groups.get": ok(resource) } }, [
        `${place}.page`,
        `${other}.detail.details`,
        `${other}.detail.access`,
        `${other}.actions.edit`,
      ]);

      await expect.element(heading("Engineering")).toBeVisible();
      await expect.element(heading("Details", { exact: false })).not.toBeInTheDocument();
      await expect.element(heading("Access", { exact: false })).not.toBeInTheDocument();
      await expect.element(link("Edit", { exact: false })).not.toBeInTheDocument();
      cleanup();
    }
  },
);

test(
  "an allowed action never shows what a product rule withholds",
  {
    tags: [Features.Access, Features.Organizations, Features.Tickets, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-BR-0040"], testcase: ["ACCESS-TC-0206:Uf5zl_Tv"] },
  },
  async () => {
    const everything = [
      "organization-groups.page",
      "organization-groups.detail.details",
      "organization-groups.actions.create",
      "organization-groups.actions.delete",
      "organization-groups.actions.edit",
    ];

    show(
      {
        content: (
          <AccessPlaceContext value={{ organizationId, readOnly: true }}>
            <AccessResourceList kind="groups" />
          </AccessPlaceContext>
        ),
        answers: { "groups.list": ok([resource]) },
      },
      everything,
    );

    await expect.element(shownText("Engineering")).toBeVisible();
    await expect.element(link("Add group", { exact: false })).not.toBeInTheDocument();
    cleanup();

    show(
      {
        content: inOrganization(<AccessResourceDetail kind="groups" id="engineering" />),
        answers: { "groups.get": ok({ ...resource, managed: true }) },
      },
      everything,
    );

    await expect.element(heading("Engineering")).toBeVisible();
    await expect.element(link("Edit", { exact: false })).not.toBeInTheDocument();
    cleanup();

    const access = screens.find((candidate) => candidate.name === "access of a person")!;

    show({ content: inOrganization(<PersonAccess id="ada" userId="ada" />), answers: access.answers }, [
      ...access.parts,
      "organization-people.actions.edit",
    ]);

    await expect.element(heading("Ada Lovelace")).toBeVisible();
    await expect.element(button("Save changes", { exact: false })).not.toBeInTheDocument();
  },
);

const columnHeaders = () => [...document.querySelectorAll("th")].map((header) => header.textContent);
const checkboxCount = () => document.querySelectorAll("[role=checkbox]").length;

describe(
  "sections and fields",
  {
    tags: [Features.Access, Features.Organizations, Features.Tickets, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-UI-0007"] },
  },
  () => {
    const sections: { screen: string; part: UIResourceId; content: (options?: { exact: boolean }) => Locator }[] = [
      { screen: "person detail", part: "people.detail.profile", content: (options) => heading("Profile", options) },
      { screen: "person detail", part: "people.detail.access", content: (options) => heading("Access", options) },
      { screen: "groups detail", part: "groups.detail.details", content: (options) => heading("Details", options) },
      { screen: "groups detail", part: "groups.detail.access", content: (options) => heading("Access", options) },
      { screen: "roles detail", part: "roles.detail.details", content: (options) => heading("Details", options) },
      { screen: "roles detail", part: "roles.detail.access", content: (options) => heading("Access", options) },
      {
        screen: "organization-groups detail",
        part: "organization-groups.detail.details",
        content: (options) => heading("Details", options),
      },
      {
        screen: "organization-groups detail",
        part: "organization-groups.detail.access",
        content: (options) => heading("Access", options),
      },
      {
        screen: "organization-roles detail",
        part: "organization-roles.detail.details",
        content: (options) => heading("Details", options),
      },
      {
        screen: "organization-roles detail",
        part: "organization-roles.detail.access",
        content: (options) => heading("Access", options),
      },
      {
        screen: "access of a person",
        part: "organization-people.detail.access",
        content: (options) =>
          shownText(
            "These groups and roles count in this organization only. Inherited entries refresh after you save.",
            options,
          ),
      },
      {
        screen: "configuration",
        part: "configuration.detail.user-retention",
        content: (options) => heading("User retention", options),
      },
      {
        screen: "configuration",
        part: "configuration.detail.comment-retention",
        content: (options) => heading("Deleted comment retention", options),
      },
      {
        screen: "ticket type detail",
        part: "ticket-types.detail.general",
        content: (options) => page.getByRole("tab", { name: "General", ...options }),
      },
      {
        screen: "ticket type detail",
        part: "ticket-types.detail.templates",
        content: (options) => page.getByRole("tab", { name: "Templates", ...options }),
      },
      {
        screen: "ticket field detail",
        part: "ticket-fields.detail.properties",
        content: (options) => heading("Properties", options),
      },
      {
        screen: "ticket field detail",
        part: "ticket-fields.detail.capabilities",
        content: (options) => heading("Query capabilities", options),
      },
    ];

    test.each(sections)(
      "$screen shows $part only when it is allowed",
      { meta: { testcase: ["ACCESS-TC-0205:u-QstR4s"] } },
      async ({ screen: name, part, content }) => {
        const screen = screens.find((candidate) => candidate.name === name)!;
        const page = screen.parts[0]!;
        const others = sections.filter((section) => section.screen === name && section.part !== part);
        const names = screen.parts.filter((allowed) => allowed.includes(".fields."));

        show(screen, [page, ...names, ...others.map((section) => section.part)]);
        await expect.poll(() => server.calls.length).toBeGreaterThan(0);
        for (const other of others) {
          await expect.element(other.content()).toBeInTheDocument();
        }
        await expect.element(content({ exact: false })).not.toBeInTheDocument();
        cleanup();

        show(screen, [page, ...names, part]);
        await expect.element(content()).toBeInTheDocument();
      },
    );

    const deletable = screens.filter(({ actions }) =>
      Object.keys(actions).some((part) => part.endsWith(".actions.delete")),
    );

    test.each(deletable)(
      "$name keeps no empty selection column without its delete action",
      { meta: { testcase: ["ACCESS-TC-0205:u-QstR4s"] } },
      async (screen) => {
        const remove = Object.keys(screen.actions).find((part) => part.endsWith(".actions.delete")) as UIResourceId;
        // A narrow window shows cards in place of the table.
        const { innerWidth, innerHeight } = globalThis;
        await page.viewport(1280, 800);
        onTestFinished(() => page.viewport(innerWidth, innerHeight));

        show(screen, [...screen.parts, remove]);
        await expect.element(screen.ready()).toBeVisible();
        await expect.poll(checkboxCount).toBeGreaterThan(0);
        const offered = columnHeaders();
        cleanup();

        show(screen, screen.parts);
        await expect.element(screen.ready()).toBeVisible();
        expect(checkboxCount()).toBe(0);
        expect(columnHeaders()).toEqual(offered.slice(1));
        expect(columnHeaders()).not.toContain("");
      },
    );

    test(
      "a tab that becomes hidden gives way to the other one",
      { meta: { testcase: ["ACCESS-TC-0205:u-QstR4s"] } },
      async () => {
        const screen = screens.find((candidate) => candidate.name === "ticket type detail")!;
        show(screen, screen.parts);
        await expect.element(tab("General")).toHaveAttribute("aria-selected", "true");

        server.allowed = screen.parts.filter((part) => part !== "ticket-types.detail.general");
        focusManager.setFocused(false);
        focusManager.setFocused(true);

        await expect.element(tab("General", { exact: false })).not.toBeInTheDocument();
        await expect.element(tab("Templates")).toHaveAttribute("aria-selected", "true");
        await expect.element(page.getByRole("tabpanel")).toBeVisible();
      },
    );

    const fields = [
      { part: "first-name", value: "Ada" },
      { part: "last-name", value: "Lovelace" },
      { part: "username", value: "ada.l" },
      { part: "email", value: "ada@example.test" },
      { part: "display-name", value: "Ada Lovelace" },
      { part: "status", value: "ACTIVE" },
    ] as const;

    test.each(fields)(
      "a person shows the field $part only when it is allowed",
      { meta: { testcase: ["ACCESS-TC-0205:u-QstR4s"] } },
      async ({ part, value }) => {
        const screen = screens.find((candidate) => candidate.name === "person detail")!;
        const others = fields.filter((field) => field.part !== part);
        const base: UIResourceId[] = ["people.page", "people.detail.profile"];

        show(screen, [...base, ...others.map((field) => `people.detail.fields.${field.part}` as const)]);
        await expect.element(heading("Profile")).toBeVisible();
        await expect.element(page.getByText(value).first()).not.toBeInTheDocument();
        cleanup();

        show(screen, [...base, `people.detail.fields.${part}`]);
        await expect.element(shownText(value)).toBeVisible();
      },
    );

    test(
      "a page of an ACL log shows its cards only when they are allowed",
      { meta: { testcase: ["ACCESS-TC-0205:u-QstR4s"] } },
      async () => {
        const screen = {
          content: <AclLogDetail id="log-1" />,
          answers: {
            "aclLogs.get": ok({ entry: logEntry, roles: [], groups: [] }),
            "aclLogs.statements": ok([]),
          },
        };

        show(screen, ["acl-log.page"]);
        await expect.element(heading("log-1")).toBeVisible();
        for (const name of ["Actor", "Input", "Statement"]) {
          await expect.element(heading(name, { exact: false })).not.toBeInTheDocument();
        }
        expect(server.calls.filter((call) => call.startsWith("aclLogs."))).toEqual(["aclLogs.get"]);
        cleanup();

        show(screen, ["acl-log.page", "acl-log.detail.actor"]);
        await expect.element(heading("Actor")).toBeVisible();
        await expect.element(heading("Input", { exact: false })).not.toBeInTheDocument();
      },
    );

    test(
      "the playground offers to create its Statement only when that is allowed",
      { meta: { testcase: ["ACCESS-TC-0204:y_QJUgA2"] } },
      async () => {
        const screen = { content: <StatementPlayground />, answers: {} };

        show(screen, ["statement-playground.page"]);
        await expect.element(heading("Statement playground")).toBeVisible();
        await expect.element(button("Create Statement", { exact: false })).not.toBeInTheDocument();
        cleanup();

        show(screen, ["statement-playground.page", "statement-playground.actions.create"]);
        await expect.element(button("Create Statement")).toBeInTheDocument();
      },
    );
  },
);

describe(
  "compact rows of people, Groups and Roles",
  {
    tags: [Features.Access, Features.People, Browsers.Touch],
    meta: { requirement: ["AUTHORIZATION-BR-0039", "AUTHORIZATION-FR-0022"] },
  },
  () => {
    test.each([
      { area: "people", name: "Ada Lovelace", add: "Add user" },
      { area: "groups", name: "Engineering", add: "Add group" },
      { area: "roles", name: "Engineering", add: "Add role" },
    ] as const)(
      "$area offer no change with only the page allowed, and exactly the action that is allowed",
      { meta: { testcase: ["UI-ACCESS-TC-0001:kKk4HV8C"] } },
      async ({ area, name, add }) => {
        const screen = screens.find((candidate) => candidate.name === `${area} list`)!;
        const { innerWidth, innerHeight } = globalThis;
        await page.viewport(390, 844);
        onTestFinished(() => page.viewport(innerWidth, innerHeight));

        const offered = {
          checkbox: () => page.getByRole("checkbox"),
          delete: () => button("Delete", { exact: true }),
          add: () => link(add),
        };

        const cases = [
          { allowed: [], shown: [] },
          { allowed: [`${area}.actions.create`], shown: ["add"] },
          { allowed: [`${area}.actions.delete`], shown: ["checkbox", "delete"] },
        ] as const;

        for (const { allowed, shown } of cases) {
          show(screen, [`${area}.page`, ...allowed]);
          await expect.element(link(name)).toBeVisible();

          // What is allowed first: once it shows, the decisions have arrived and the rest stays away.
          for (const control of shown) {
            await expect.poll(() => offered[control]().elements().length).toBeGreaterThan(0);
          }

          for (const [control, locator] of Object.entries(offered)) {
            if (!(shown as readonly string[]).includes(control)) {
              expect(locator().elements()).toHaveLength(0);
            }
          }
          cleanup();
        }
      },
    );
  },
);
