import { cleanup, render } from "@testing-library/react";
import { isValidElement, type ReactNode } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { ConfigurationView } from "#/features/configuration/ConfigurationView.tsx";
import { PersonDetail } from "#/features/identity/PersonDetail.tsx";
import { UIPageGuard } from "#/features/shared/ui-access/UiPageGuard.tsx";
import { UIAccessProvider } from "#/internal/shared/ui-access/UiAccessProvider.tsx";
import { UI_MANIFEST_VERSION } from "#/internal/shared/ui-access/ui-resources.generated.ts";
import { FeatureTestProvider } from "#/test/FeatureTestProvider.tsx";
import { Browsers, Features } from "../../../../../../test/tags";

const server = vi.hoisted(() => {
  // next/link reads build-time variables that only the Next.js compiler replaces.
  Object.assign(globalThis, { process: { env: {} } });

  return {
    allowed: [] as string[],
    /** Every operation that was asked, but not the decisions. */
    calls: [] as string[],
    decisions: 0,
    answers: new Map<string, unknown>(),
  };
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
        server.decisions += 1;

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

vi.mock("#/internal/server/auth/page-session.ts", () => ({
  requirePageSession: async () => ({ user: { id: "me", userId: "me" } }),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/overview",
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, back: () => {} }),
  useSearchParams: () => new URLSearchParams(),
  useParams: () => ({}),
}));

beforeEach(() => {
  server.allowed = [];
  server.calls = [];
  server.decisions = 0;
  server.answers = new Map<string, unknown>([["version", UI_MANIFEST_VERSION]]);
});

afterEach(cleanup);

/** Every page of the workspace but the overview and the settings, with what must be shown to open it. */
const pages: Record<string, string[]> = {
  "instance/access-logs/[requestId]": ["acl-log.page"],
  "instance/access-logs": ["acl-log.page"],
  "instance/roles/[roleId]/edit": ["roles.page", "roles.actions.edit"],
  "instance/roles/[roleId]": ["roles.page"],
  "instance/roles/new": ["roles.page", "roles.actions.create"],
  "instance/roles": ["roles.page"],
  "instance/access-rules/playground": ["statement-playground.page"],
  "instance/access-rules": ["access-rules.page"],
  "instance/audit-logs/users": ["audit-history.page"],
  "instance/configuration": ["configuration.page"],
  "instance/settings/email": ["email.page"],
  "instance/organizations": ["organizations.page"],
  "instance/groups/[groupId]/edit": ["groups.page", "groups.actions.edit"],
  "instance/groups/[groupId]": ["groups.page"],
  "instance/groups/new": ["groups.page", "groups.actions.create"],
  "instance/groups": ["groups.page"],
  "instance/users/[personId]/edit": ["people.page", "people.actions.edit"],
  "instance/users/[personId]": ["people.page"],
  "instance/users/new": ["people.page", "people.actions.create"],
  "instance/users": ["people.page"],
  "org/groups/[groupId]/edit": ["organization-groups.page", "organization-groups.actions.edit"],
  "org/groups/[groupId]": ["organization-groups.page"],
  "org/groups/new": ["organization-groups.page", "organization-groups.actions.create"],
  "org/groups": ["organization-groups.page"],
  "org/members/[personId]": ["organization-people.page"],
  "org/members": ["organization-people.page"],
  "org/directory": ["organization-directory.page"],
  "org/project/[projectKey]/members/[personId]": ["project-members.page"],
  "org/project/[projectKey]/members": ["project-members.page"],
  "org/project/[projectKey]/ticket-fields/[fieldId]": ["ticket-fields.page"],
  "org/project/[projectKey]/ticket-fields": ["ticket-fields.page"],
  "org/project/[projectKey]/ticket-types/[ticketTypeId]": ["ticket-types.page"],
  "org/project/[projectKey]/ticket-types": ["ticket-types.page"],
  "org/project/[projectKey]/tickets/[ticketId]": ["tickets.page"],
  "org/project/[projectKey]/tickets/new": ["tickets.page", "tickets.actions.create"],
  "org/project/[projectKey]/tickets": ["tickets.page"],
  "org/projects": ["projects.page"],
  "org/roles/[roleId]/edit": ["organization-roles.page", "organization-roles.actions.edit"],
  "org/roles/[roleId]": ["organization-roles.page"],
  "org/roles/new": ["organization-roles.page", "organization-roles.actions.create"],
  "org/roles": ["organization-roles.page"],
  "org/access-rules/new": ["organization-rules.page", "organization-rules.actions.create"],
  "org/access-rules": ["organization-rules.page"],
  "org/ticket-fields/[fieldId]": ["ticket-fields.page"],
  "org/ticket-fields": ["ticket-fields.page"],
  "org/ticket-types/[ticketTypeId]": ["ticket-types.page"],
  "org/ticket-types": ["ticket-types.page"],
  "org/tickets/[ticketId]": ["tickets.page"],
  "org/tickets/new": ["tickets.page", "tickets.actions.create"],
  "org/tickets": ["tickets.page"],
};

type Page = (input: object) => ReactNode | Promise<ReactNode>;

// Only the pages of the workspace are loaded: others import code that runs on the server alone.
const workspacePages = new Map(
  Object.entries(import.meta.glob<{ default: Page }>("../../**/page.tsx")).flatMap(([file, load]) => {
    const route = /\(workspace\)\/(.+)\/page\.tsx$/u
      .exec(file)?.[1]
      // Neither the layout group nor the key of the Organization is part of what a page is about.
      ?.replace("(access)/", "")
      .replace("[organizationKey]/", "");

    // Overview and the Settings of each scope hold nothing to protect.
    return route && route !== "overview" && !/(^|\/)settings$/u.test(route) ? [[route, load] as const] : [];
  }),
);

/** The element of a page, for a record that does not exist. */
async function open(route: string) {
  const missing = "00000000-0000-4000-8000-00000000dead";

  const parameters = Promise.resolve({
    requestId: missing,
    roleId: missing,
    groupId: missing,
    personId: missing,
    fieldId: missing,
    ticketTypeId: missing,
    ticketId: missing,
  });

  const loaded = await workspacePages.get(route)?.();

  return loaded?.default({ params: parameters, searchParams: Promise.resolve({}) });
}

/** The parts that the guards around a page name, from the outside in. */
function guardsOf(node: ReactNode) {
  const names: string[] = [];
  let current = node;

  while (isValidElement<{ id: string; children: ReactNode }>(current) && current.type === UIPageGuard) {
    names.push(current.props.id);
    current = current.props.children;
  }

  return names;
}

function shown(content: ReactNode) {
  render(
    <FeatureTestProvider sdk={sdk}>
      <UIAccessProvider organizationId="11111111-1111-4111-8111-111111111111" settled>
        {content}
      </UIAccessProvider>
    </FeatureTestProvider>,
  );
}

const denied = (options?: { exact: boolean }) => page.getByText("You do not have access to this page.", options);

test(
  "every page of the workspace is guarded by the parts that open it",
  {
    tags: [Features.Access, Features.General, Features.Organizations, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-UI-0007", "AUTHORIZATION-BR-0039"] },
  },
  async () => {
    expect([...workspacePages.keys()].toSorted()).toEqual(Object.keys(pages).toSorted());

    // One at a time: the pages of a Project export those of an Organization, and WebKit 17.4 can run a module before
    // its own imports when two imports of it race.
    const guards: [string, string[]][] = [];
    for (const route of Object.keys(pages)) {
      guards.push([route, guardsOf(await open(route))]);
    }

    expect(Object.fromEntries(guards)).toEqual(pages);
  },
);

test(
  "the address of a hidden page says that there is no access and requests nothing about it",
  {
    tags: [Features.Access, Features.General, Features.Organizations, Browsers.Fine],
    meta: {
      requirement: ["AUTHORIZATION-UI-0007", "AUTHORIZATION-BR-0039", "WORKSPACE-UI-0002"],
      testcase: ["ACCESS-TC-0203:Kvyzbrmm", "WORKSPACE-TC-0047:VlxH1S-p", "WORKSPACE-TC-0354:RtJI7gtR"],
    },
  },
  async () => {
    for (const [route, needed] of Object.entries(pages)) {
      // Everything but one of the parts that the page needs, one at a time.
      for (const missing of needed) {
        server.allowed = needed.filter((id) => id !== missing);
        shown(await open(route));

        await expect.element(denied(), { message: `${route} without ${missing}` }).toBeVisible();
        cleanup();
      }
    }

    expect(server.calls).toEqual([]);
  },
);

const forbidden = { ok: false, status: 403 };

test(
  "a page whose content is refused says so in place of it and does not ask again",
  {
    tags: [Features.Access, Features.General, Features.Organizations, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-UI-0007"], testcase: ["ACCESS-TC-0202:7hfUFVRd"] },
  },
  async () => {
    server.allowed = ["roles.page"];
    server.answers.set("roles.list", forbidden);
    shown(await open("instance/roles"));

    await expect.element(page.getByText(/^You do not have access to this resource\./)).toBeVisible();
    await expect.element(denied({ exact: false })).not.toBeInTheDocument();
    const asked = [server.calls.length, server.decisions];
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect([server.calls.length, server.decisions]).toEqual(asked);
  },
);

const person = {
  ok: true,
  value: {
    success: true,
    data: { id: "ann", username: "ann", displayName: "Ann", status: "ACTIVE", emails: [], groups: [], roles: [] },
  },
};

test(
  "a hidden section of a page renders nothing and requests nothing",
  {
    tags: [Features.Access, Features.General, Features.Organizations, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-UI-0007", "AUTHORIZATION-BR-0039"] },
  },
  async () => {
    server.allowed = ["people.page", "people.detail.fields.display-name", "configuration.page"];
    server.answers.set("users.get", person);

    shown(
      <>
        <PersonDetail id="ann" userId="grace" />
        <ConfigurationView />
      </>,
    );

    await expect.element(page.getByRole("heading", { name: "Ann" })).toBeVisible();
    await expect.element(page.getByRole("heading", { name: "Configuration" })).toBeVisible();
    await expect.element(page.getByText("Effective Statements", { exact: false })).not.toBeInTheDocument();
    await expect.element(page.getByText("Comment retention", { exact: false })).not.toBeInTheDocument();
    expect(server.calls).not.toContain("users.effectiveStatements");
    expect(server.calls).not.toContain("configuration.getCommentRetention");
  },
);

test(
  "a section that is shown says so when its content is refused",
  {
    tags: [Features.Access, Features.General, Features.Organizations, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-UI-0007"] },
  },
  async () => {
    server.allowed = ["configuration.page", "configuration.detail.comment-retention"];
    server.answers.set("configuration.getCommentRetention", forbidden);
    shown(<ConfigurationView />);

    await expect.element(page.getByText(/^You do not have access to this resource\./)).toBeVisible();
    await expect.element(page.getByRole("spinbutton")).not.toBeInTheDocument();
  },
);
