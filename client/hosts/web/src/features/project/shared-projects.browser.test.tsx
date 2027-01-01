import type {
  Project,
  ProjectOrganization,
  ReceivedProjectInvitation,
  SentProjectInvitation,
} from "@taskmigo/protocol";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, onTestFinished, test, vi } from "vitest";
import { page, userEvent, type Locator } from "vitest/browser";
import { AccessPlaceContext } from "#/features/identity/access-resource/access-place.ts";
import { WorkOrganizationContext } from "#/internal/runtime/organization/work-organization.ts";
import { DecidedUi } from "#/test/AllowedUi.tsx";
import "#/test/application-styles.ts";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { ProjectList } from "./ProjectList.tsx";
import { Browsers, Features } from "../../../../../test/tags";

// next/link reads build-time variables that only the Next.js compiler replaces.
vi.hoisted(() => Object.assign(globalThis, { process: { env: {} } }));
vi.mock("#/features/account/time-zone/Instant.tsx", () => ({ Instant: ({ at }: { at: string }) => at }));

afterEach(cleanup);

const ok = (data: unknown) => ({ ok: true, value: { success: true, data, meta: {} } });
const refused = (status: number) => ({ ok: false, status });

const acme = "11111111-1111-4111-8111-111111111111";
const globex = "66666666-6666-4666-8666-666666666666";
const ada = { id: "44444444-4444-4444-8444-444444444444", username: "ada", name: "Ada" };

const organization = (id: string, name: string, role: ProjectOrganization["role"] = "OWNER"): ProjectOrganization => ({
  id,
  key: name.toLowerCase(),
  name,
  role,
  archived: false,
});

const project = (name: string, id: string, organizations: ProjectOrganization[]): Project => ({
  id,
  organizationId: acme,
  key: name.toLowerCase(),
  name,
  status: "ACTIVE",
  role: organizations.find((item) => item.id === acme)!.role,
  organizations,
});

const websiteId = "22222222-2222-4222-8222-222222222222";
const alone = project("Mobile", "33333333-3333-4333-8333-333333333333", [organization(acme, "Acme")]);
const invitationId = "77777777-7777-4777-8777-777777777777";

/** Keeps one shared Project, its Organizations and the invitations like the server. */
function createServer({
  organizations = [organization(acme, "Acme"), organization(globex, "Globex", "CONTRIBUTOR")],
  received = [] as ReceivedProjectInvitation[],
  others = [] as Project[],
  waiting = [] as SentProjectInvitation[],
} = {}) {
  let participants = organizations;
  let sent = waiting;
  let open = received;
  const overview = () => ok({ organizations: participants, invitations: sent });

  return {
    list: vi.fn(async () => {
      const website = participants.some(({ id }) => id === acme) ? [project("Website", websiteId, participants)] : [];

      return ok([...website, alone, ...others]);
    }),
    available: vi.fn(async () => ok([])),
    organizations: vi.fn(async () => overview()),
    invitations: vi.fn(async () => ok(open)),
    invite: vi.fn(async ({ organizationKey, role }: { organizationKey: string; role: "OWNER" }): Promise<object> => {
      sent = [
        {
          id: invitationId,
          organizationId: globex,
          organizationKey,
          organizationName: "Initech",
          role,
        },
      ];

      return overview();
    }),
    withdrawInvitation: vi.fn(async () => {
      sent = [];

      return overview();
    }),
    becomeContributor: vi.fn(async () => overview()),
    endParticipation: vi.fn(async ({ endedOrganizationId }: { endedOrganizationId: string }) => {
      participants = participants.filter(({ id }) => id !== endedOrganizationId);

      return ok({});
    }),
    acceptInvitation: vi.fn(async (_input: object): Promise<object> => {
      open = [];

      return ok({});
    }),
    declineInvitation: vi.fn(async (_input: object): Promise<object> => {
      open = [];

      return ok({});
    }),
  };
}

function open({ server = createServer(), denied = [] as string[], readOnly = false } = {}) {
  render(
    <IntlTestProvider>
      <DecidedUi denied={denied}>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <SDKProvider sdk={{ projects: server } as never}>
            <WorkOrganizationContext value={{ key: "acme", readOnly }}>
              <AccessPlaceContext value={{ organizationId: acme, readOnly }}>
                <DialogScope>
                  <ProjectList viewer={ada} mayListPeople />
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
const button = (name: string) => page.getByRole("button", { name, exact: true });
const dialog = page.getByRole("dialog").last();

async function openOrganizations() {
  await userEvent.click(button("Actions for Website"));
  await userEvent.click(button("Organizations"));
  await expect.element(dialog).toMatchTextContent("Globex");
}

test(
  "each project says how the organization takes part and who else does",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["WORKSPACE-UI-0012"], testcase: ["WORKSPACE-TC-0331:737uFS5M"] },
  },
  async () => {
    const theirs = project("Docs", "99999999-9999-4999-8999-999999999999", [
      organization(acme, "Acme", "CONTRIBUTOR"),
      organization(globex, "Globex"),
    ]);

    open({ server: createServer({ others: [theirs] }) });

    await expect.element(row("Docs")).toMatchTextContent("Contributor · Shared with Globex");
    await expect.element(row("Website")).toMatchTextContent("Owner · Shared with Globex");
    await expect.element(row("Mobile")).toMatchTextContent("Owner");
    await expect.element(row("Mobile")).not.toMatchTextContent("Shared with");
    await expect.element(page.getByRole("link", { name: "Globex" })).not.toBeInTheDocument();
  },
);

const invitation: ReceivedProjectInvitation = {
  id: invitationId,
  role: "OWNER",
  project: { id: "88888888-8888-4888-8888-888888888888", key: "launch", name: "Launch" },
  owners: [organization(globex, "Globex")],
};

test(
  "a refused answer keeps the invitation with the reason, and a second one succeeds",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["WORKSPACE-UI-0012"], testcase: ["WORKSPACE-TC-0333:kZz4XK0p"] },
  },
  async () => {
    const server = createServer({ received: [invitation] });
    server.acceptInvitation.mockResolvedValueOnce(refused(409));
    open({ server });

    await expect.element(page.getByRole("list").first()).toMatchTextContent("Offered role: Owner. Owned by Globex.");
    await userEvent.click(button("Accept the invitation to Launch"));
    await expect.element(page.getByRole("alert")).toMatchTextContent("The invitation to Launch was not accepted");
    await expect.element(page.getByRole("alert")).toMatchTextContent("may already have a project with this key");
    await expect.element(button("Accept the invitation to Launch")).toBeVisible();

    await userEvent.click(button("Accept the invitation to Launch"));
    await expect.element(button("Accept the invitation to Launch")).not.toBeInTheDocument();

    expect(server.acceptInvitation.mock.lastCall?.[0]).toEqual({
      invitationId,
      accessScope: { organizationId: acme },
    });

    cleanup();

    const declining = createServer({ received: [invitation] });
    declining.declineInvitation.mockResolvedValueOnce(refused(409));
    open({ server: declining });

    await userEvent.click(button("Decline the invitation to Launch"));
    await expect.element(page.getByRole("alert")).toMatchTextContent("The invitation to Launch was not declined");
    await expect.element(page.getByRole("alert")).toMatchTextContent("The invitation may no longer be open.");
    await userEvent.click(button("Decline the invitation to Launch"));
    await expect.element(button("Decline the invitation to Launch")).not.toBeInTheDocument();
  },
);

test(
  "an owner invites by key, keeps a refused entry and withdraws an invitation",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["WORKSPACE-UI-0012"], testcase: ["WORKSPACE-TC-0335:ED_Ce32G"] },
  },
  async () => {
    const server = createServer();
    server.invite.mockResolvedValueOnce(refused(404));
    open({ server });
    await openOrganizations();
    const key = dialog.getByRole("textbox", { name: "Organization key" });

    const role = dialog.getByRole("combobox", { name: "Role" });

    await userEvent.fill(key, "initech");
    await userEvent.click(role);
    await userEvent.click(page.getByRole("option", { name: "Owner", exact: true }));
    await userEvent.click(dialog.getByRole("button", { name: "Invite organization" }));
    await expect.element(dialog.getByRole("alert")).toMatchTextContent("The organization was not invited");
    await expect.element(dialog.getByRole("alert")).toMatchTextContent("Check the key.");
    await expect.element(key).toHaveValue("initech");
    await expect.element(role).toMatchTextContent("Owner");
    // The key is typed; no Organization is offered to pick.
    await expect.element(page.getByRole("listbox")).not.toBeInTheDocument();
    await expect.element(page.getByRole("option")).not.toBeInTheDocument();

    await userEvent.click(dialog.getByRole("button", { name: "Invite organization" }));
    await expect.element(dialog).toMatchTextContent("Invited: Owner");
    await expect.element(dialog).toMatchTextContent("Invited initech. It takes part once it accepts.");
    await expect.element(key).toHaveFocus();
    await userEvent.click(dialog.getByRole("button", { name: "Withdraw the invitation for Initech" }));
    await expect.element(dialog).not.toMatchTextContent("Invited: Owner");
  },
);

test(
  "removing and leaving say that members stop representing the organization, also without sight of the members",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: {
      requirement: ["WORKSPACE-UI-0012", "USER-UI-0009"],
      testcase: ["WORKSPACE-TC-0347:El4GWF7n"],
    },
  },
  async () => {
    // The members of the Project are neither read nor counted, so the text says the same whether there are any.
    open({
      server: createServer({ organizations: [organization(acme, "Acme"), organization(globex, "Globex")] }),
      denied: ["project-members.page"],
    });

    await openOrganizations();
    const question = page.getByRole("alertdialog");

    await userEvent.click(dialog.getByRole("button", { name: "Leave" }));
    await expect.element(question).toMatchTextContent("Members stop representing the organization.");
    await userEvent.click(question.getByRole("button", { name: "Cancel" }));
    cleanup();

    open();
    await openOrganizations();
    await userEvent.click(dialog.getByRole("button", { name: "Remove Globex" }));
    await expect.element(question).toMatchTextContent("Members stop representing the organization.");
  },
);

test(
  "removing and leaving ask first and say that access in the project stays",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["WORKSPACE-UI-0012"], testcase: ["WORKSPACE-TC-0336:RBx629mJ"] },
  },
  async () => {
    const server = open();
    await openOrganizations();
    await userEvent.click(dialog.getByRole("button", { name: "Remove Globex" }));
    const question = page.getByRole("alertdialog");

    await expect.element(question).toMatchTextContent("Members and their access in the project stay");
    await userEvent.click(question.getByRole("button", { name: "Cancel" }));
    expect(server.endParticipation).not.toHaveBeenCalled();

    await userEvent.click(dialog.getByRole("button", { name: "Remove Globex" }));
    await userEvent.click(question.getByRole("button", { name: "Remove organization" }));
    await expect.element(dialog).not.toMatchTextContent("Globex");
    cleanup();

    const leaving = open({
      server: createServer({ organizations: [organization(acme, "Acme"), organization(globex, "Globex")] }),
    });

    await openOrganizations();
    await userEvent.click(dialog.getByRole("button", { name: "Leave" }));
    await expect.element(question).toMatchTextContent("Members and their access in the project stay");
    await userEvent.click(question.getByRole("button", { name: "Cancel" }));
    expect(leaving.endParticipation).not.toHaveBeenCalled();
    await userEvent.click(dialog.getByRole("button", { name: "Leave" }));
    await userEvent.click(question.getByRole("button", { name: "Leave project" }));

    const told = page.getByRole("status").filter({ hasText: "Your organization left Website." });
    await expect.element(told).toHaveFocus();

    expect(leaving.endParticipation.mock.lastCall?.[0]).toEqual({
      id: websiteId,
      endedOrganizationId: acme,
      accessScope: { organizationId: acme },
    });
  },
);

test(
  "the only owner is told that another owner is needed first",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["WORKSPACE-UI-0012"], testcase: ["WORKSPACE-TC-0337:rWYrf-Q3"] },
  },
  async () => {
    open();
    await openOrganizations();

    await expect
      .element(dialog)
      .toMatchTextContent("Another owner that is not archived is needed before your organization can leave");

    await expect.element(dialog.getByRole("button", { name: "Leave" })).not.toBeInTheDocument();
    await expect.element(dialog.getByRole("button", { name: "Make contributor" })).not.toBeInTheDocument();
  },
);

const initech = "55555555-5555-4555-8555-555555555555";

test(
  "an owner is offered every change, a contributor only to leave, and without permission nothing",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["WORKSPACE-UI-0012"], testcase: ["WORKSPACE-TC-0334:XUo_WS3W"] },
  },
  async () => {
    const owners = [
      organization(acme, "Acme"),
      organization(globex, "Globex"),
      organization(initech, "Initech", "CONTRIBUTOR"),
    ];

    const offered = (name: string) => dialog.getByRole("button", { name, exact: true });
    const key = dialog.getByRole("textbox", { name: "Organization key" });
    open({ server: createServer({ organizations: owners }) });
    await openOrganizations();

    await expect.element(offered("Leave")).toBeVisible();
    await expect.element(offered("Make contributor")).toBeVisible();
    await expect.element(offered("Remove Initech")).toBeVisible();
    await expect.element(offered("Remove Globex")).not.toBeInTheDocument();
    await userEvent.fill(key, "other");
    await userEvent.click(offered("Invite organization"));
    await expect.element(offered("Withdraw the invitation for Initech")).toBeVisible();
    cleanup();

    const contributing = [
      organization(acme, "Acme", "CONTRIBUTOR"),
      organization(globex, "Globex"),
      organization(initech, "Initech", "CONTRIBUTOR"),
    ];

    open({ server: createServer({ organizations: contributing }) });
    await openOrganizations();

    await expect.element(offered("Leave")).toBeVisible();
    await expect.element(offered("Make contributor")).not.toBeInTheDocument();
    await expect.element(offered("Remove Globex")).not.toBeInTheDocument();
    await expect.element(offered("Remove Initech")).not.toBeInTheDocument();
    await expect.element(key).not.toBeInTheDocument();
    cleanup();

    const waiting: SentProjectInvitation[] = [
      {
        id: invitationId,
        organizationId: globex,
        organizationKey: "umbrella",
        organizationName: "Umbrella",
        role: "OWNER",
      },
    ];

    open({
      server: createServer({ organizations: owners, waiting }),
      denied: ["projects.actions.invite", "projects.actions.participation"],
    });

    await openOrganizations();

    await expect.element(dialog).toMatchTextContent("Umbrella");
    for (const name of [
      "Leave",
      "Make contributor",
      "Remove Initech",
      "Invite organization",
      "Withdraw the invitation for Umbrella",
    ]) {
      await expect.element(offered(name)).not.toBeInTheDocument();
    }
    await expect.element(key).not.toBeInTheDocument();
  },
);

test(
  "a refused answer is still told when the invitation is gone, and an accepted one is confirmed",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["WORKSPACE-UI-0012"] },
  },
  async () => {
    const server = createServer({ received: [invitation] });
    let withdrawn = false;
    server.invitations.mockImplementation(async () => ok(withdrawn ? [] : [invitation]));

    server.acceptInvitation.mockImplementationOnce(async () => {
      withdrawn = true;

      return refused(404);
    });

    open({ server });

    await userEvent.click(button("Accept the invitation to Launch"));
    await expect.element(button("Accept the invitation to Launch")).not.toBeInTheDocument();
    await expect.element(page.getByRole("alert")).toMatchTextContent("The invitation to Launch was not accepted");
    cleanup();

    open({ server: createServer({ received: [invitation] }) });
    await userEvent.click(button("Accept the invitation to Launch"));
    const told = page.getByRole("status").filter({ hasText: "You accepted the invitation to Launch." });
    await expect.element(told).toHaveFocus();
  },
);

test(
  "becoming a contributor asks first and says what the organization can no longer do",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["WORKSPACE-UI-0012"] },
  },
  async () => {
    const organizations = [organization(acme, "Acme"), organization(globex, "Globex")];
    const server = open({ server: createServer({ organizations }) });
    await openOrganizations();
    const make = dialog.getByRole("button", { name: "Make contributor" });
    const question = page.getByRole("alertdialog");

    await userEvent.click(make);
    await expect.element(question).toMatchTextContent("It can no longer rename, archive or invite");
    await userEvent.click(question.getByRole("button", { name: "Cancel" }));
    await expect.element(make).toHaveFocus();
    expect(server.becomeContributor).not.toHaveBeenCalled();

    await userEvent.click(make);
    await userEvent.click(question.getByRole("button", { name: "Make contributor" }));
    await expect.element(question).not.toBeInTheDocument();
    expect(server.becomeContributor).toHaveBeenCalledOnce();
  },
);

test(
  "the focus stays in the organizations after one is removed",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["WORKSPACE-UI-0012"] },
  },
  async () => {
    open();
    await openOrganizations();
    const remove = dialog.getByRole("button", { name: "Remove Globex" });
    const question = page.getByRole("alertdialog");

    await userEvent.click(remove);
    await userEvent.click(question.getByRole("button", { name: "Cancel" }));
    await expect.element(remove).toHaveFocus();

    await userEvent.click(remove);
    await userEvent.click(question.getByRole("button", { name: "Remove organization" }));
    await expect.element(question).not.toBeInTheDocument();
    await expect.element(dialog.getByRole("heading", { name: "Organizations of Website" })).toHaveFocus();
  },
);

/** Whether the element can be brought wholly into the window. */
function isReachable(locator: Locator) {
  const element = locator.element();
  element.scrollIntoView({ block: "nearest" });
  const { top, bottom, left, right } = element.getBoundingClientRect();

  return top >= 0 && left >= 0 && bottom <= innerHeight && right <= innerWidth;
}

test(
  "on a narrow screen, the last organization, the invitation form and Close can be reached in the dialog",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Touch],
    meta: { requirement: ["WORKSPACE-UI-0012"], testcase: ["SHARED-PROJECTS-TC-0001:8kuFPxN4"] },
  },
  async () => {
    const { innerWidth, innerHeight } = globalThis;

    const organizations = [
      organization(acme, "Acme"),
      ...["Globex", "Initech", "Umbrella", "Stark", "Wayne", "Hooli", "Vandelay"].map((name, index) =>
        organization(`${index}0000000-0000-4000-8000-000000000000`, name, "CONTRIBUTOR"),
      ),
    ];

    const server = createServer({ organizations });
    onTestFinished(() => page.viewport(innerWidth, innerHeight));
    await page.viewport(360, 640);

    open({ server });
    await userEvent.click(button("Actions for Website"));
    await userEvent.click(button("Organizations"));
    await expect.element(dialog).toMatchTextContent("Vandelay");
    await expect.poll(() => isReachable(dialog)).toBe(true);

    const remove = button("Remove Vandelay");
    const question = page.getByRole("alertdialog");
    await expect.poll(() => isReachable(remove)).toBe(true);
    await userEvent.click(remove);
    await userEvent.click(question.getByRole("button", { name: "Cancel" }));
    await expect.element(question).not.toBeInTheDocument();

    const key = dialog.getByRole("textbox", { name: "Organization key" });
    await expect.poll(() => isReachable(key)).toBe(true);
    await userEvent.fill(key, "soylent");
    const invite = dialog.getByRole("button", { name: "Invite organization" });
    await expect.poll(() => isReachable(invite)).toBe(true);
    await userEvent.click(invite);
    await expect.poll(() => server.invite.mock.lastCall?.[0]).toMatchObject({ organizationKey: "soylent" });

    // The button below the content stands before the one at the top of the dialog.
    const close = dialog.getByRole("button", { name: "Close", exact: true }).first();
    await expect.poll(() => isReachable(close)).toBe(true);
    await userEvent.click(close);

    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  },
);

test(
  "a refused withdrawal comes into view",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["WORKSPACE-UI-0012"] },
  },
  async () => {
    const waiting: SentProjectInvitation[] = [
      {
        id: invitationId,
        organizationId: globex,
        organizationKey: "umbrella",
        organizationName: "Umbrella",
        role: "OWNER",
      },
    ];

    const server = createServer({ waiting });
    server.withdrawInvitation.mockResolvedValueOnce(refused(409) as never);
    open({ server });
    await openOrganizations();
    await userEvent.click(dialog.getByRole("button", { name: "Withdraw the invitation for Umbrella" }));

    await expect.element(dialog.getByRole("alert")).toMatchTextContent("The change was not made");
    await expect.element(dialog.getByRole("alert")).toHaveFocus();
  },
);

test(
  "an invitation says whether the organization was invited or takes part at once",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["WORKSPACE-UI-0012"] },
  },
  async () => {
    // Globex contributes already and is invited to own.
    const server = createServer();
    open({ server });
    await openOrganizations();
    const key = dialog.getByRole("textbox", { name: "Organization key" });

    await userEvent.fill(key, "globex");
    await userEvent.click(dialog.getByRole("combobox", { name: "Role" }));
    await userEvent.click(page.getByRole("option", { name: "Owner", exact: true }));
    await userEvent.click(dialog.getByRole("button", { name: "Invite organization" }));
    await expect.element(dialog).toMatchTextContent("Invited globex. It takes part once it accepts.");
    await expect.element(dialog).not.toMatchTextContent("takes part now");

    expect(server.invite.mock.lastCall?.[0]).toMatchObject({ organizationKey: "globex", role: "OWNER" });

    await userEvent.click(dialog.getByRole("button", { name: "Withdraw the invitation for Initech" }));
    await expect.element(dialog).not.toMatchTextContent("It takes part once it accepts.");
    cleanup();

    const both = createServer();

    both.invite.mockImplementationOnce(async () =>
      ok({ organizations: [organization(acme, "Acme"), organization(globex, "Globex")], invitations: [] }),
    );

    open({ server: both });
    await openOrganizations();
    await userEvent.fill(key, "globex");
    await userEvent.click(dialog.getByRole("button", { name: "Invite organization" }));

    await expect.element(dialog).toMatchTextContent("globex takes part now");

    await userEvent.click(dialog.getByRole("button", { name: "Remove Globex" }));
    await userEvent.click(page.getByRole("alertdialog").getByRole("button", { name: "Remove organization" }));
    await expect.element(dialog).not.toMatchTextContent("takes part now");
  },
);
