import type { ProjectMemberOrganization, ProjectMembership, ProjectRepresentation } from "@taskmigo/protocol";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { WorkOrganizationContext } from "#/internal/runtime/organization/work-organization.ts";
import { DecidedUi } from "#/test/AllowedUi.tsx";
import "#/test/application-styles.ts";
import english from "../../../../messages/en.json";
import { ProjectMemberPage } from "./ProjectMemberPage.tsx";
import { ProjectMembers } from "./ProjectMembers.tsx";
import { ProjectPlaceContext } from "./project-place.ts";
import { Browsers, Features } from "../../../../../../test/tags";

// next/link reads build-time variables that only the Next.js compiler replaces.
vi.hoisted(() => Object.assign(globalThis, { process: { env: {} } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("#/internal/runtime/session/session-recovery.ts", () => ({ useSessionRecovery: () => () => false }));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** Gives the browser's own calendar the date of the zone, whatever the machine that runs the test. */
function browserIn(timeZone: string) {
  const format = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
  const part = (date: Date, index: number) => Number(format.format(date).split("-")[index]);

  vi.spyOn(Date.prototype, "getFullYear").mockImplementation(function (this: Date) {
    return part(this, 0);
  });

  vi.spyOn(Date.prototype, "getMonth").mockImplementation(function (this: Date) {
    return part(this, 1) - 1;
  });

  vi.spyOn(Date.prototype, "getDate").mockImplementation(function (this: Date) {
    return part(this, 2);
  });
}

const accessScope = { organizationId: "acme", projectId: "website" };
const ada = { userId: "ada", username: "ada.l", displayName: "Ada Lovelace" };
const refused = (status: number) => ({ ok: false, status });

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

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

const membership = (change: Partial<ProjectMembership> = {}): ProjectMembership => ({
  id: "membership",
  startDate: day(-100),
  state: "CURRENT",
  version: 0,
  ...change,
});

const organization = (
  id: string,
  name: string,
  change: Partial<ProjectMemberOrganization> = {},
): ProjectMemberOrganization => ({ id, key: id, name, participating: true, archived: false, ...change });

const north = organization("north", "North");
const west = organization("west", "West");

const representation = (change: Partial<ProjectRepresentation> = {}): ProjectRepresentation => ({
  id: "north-record",
  membershipId: "membership",
  organizationId: "north",
  startDate: day(-10),
  state: "CURRENT",
  version: 0,
  ...change,
});

interface Member {
  memberships: ProjectMembership[];
  representations: ProjectRepresentation[];
  organizations: ProjectMemberOrganization[];
}

interface Change {
  recordId?: string;
  organizationId?: string;
  startDate: string;
  endDate?: string;
}

/** Keeps the person like the server, so that a change shows only after it was read again. */
function createServer(change: Partial<Member> = {}) {
  const member: Member = {
    memberships: [membership()],
    representations: [],
    organizations: [north, west],
    ...change,
  };

  const server = {
    member,
    list: vi.fn(async () => ok([])),
    get: vi.fn(async () => ok({ ...ada, ...structuredClone(member) })),
    addRepresentation: vi.fn(async ({ organizationId, startDate, endDate }: Change): Promise<object> => {
      member.representations = [
        ...member.representations,
        representation({
          id: `added-${member.representations.length}`,
          organizationId: organizationId!,
          startDate,
          ...(endDate && { endDate }),
          state: startDate > day(0) ? "UPCOMING" : "CURRENT",
        }),
      ];

      return ok(member.representations.at(-1));
    }),
    updateRepresentation: vi.fn(async ({ recordId, startDate, endDate }: Change): Promise<object> => {
      member.representations = member.representations.map((record) =>
        record.id === recordId
          ? {
              ...record,
              startDate,
              ...(endDate && { endDate }),
              state: endDate && endDate <= day(0) ? "ENDED" : record.state,
            }
          : record,
      );

      return ok(member.representations[0]);
    }),
    removeRepresentation: vi.fn(async ({ recordId }: { recordId: string }): Promise<object> => {
      member.representations = member.representations.filter(({ id }) => id !== recordId);

      return ok({ id: recordId });
    }),
    addMembership: vi.fn(async ({ startDate }: Change): Promise<object> => {
      member.memberships = [membership({ startDate })];

      return ok(member.memberships[0]);
    }),
    updateMembership: vi.fn(async ({ startDate, endDate }: Change): Promise<object> => {
      member.memberships = [membership({ startDate, ...(endDate && { endDate }) })];

      member.representations = member.representations.map((record) => ({
        ...record,
        ...(endDate && { endDate }),
      }));

      return ok(member.memberships[0]);
    }),
  };

  return server;
}

function open(
  children: ReactNode,
  { server = createServer(), denied = [] as string[], readOnly = false, loading = false, timeZone = "UTC" } = {},
) {
  render(
    <NextIntlClientProvider locale="en" messages={english} timeZone={timeZone}>
      <DecidedUi denied={denied} loading={loading}>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <SDKProvider sdk={{ projectMembers: server } as never}>
            <WorkOrganizationContext value={{ key: "acme", projectKey: "website", readOnly }}>
              <ProjectPlaceContext value={{ ...accessScope, readOnly }}>
                <DialogScope>{children}</DialogScope>
              </ProjectPlaceContext>
            </WorkOrganizationContext>
          </SDKProvider>
        </QueryClientProvider>
      </DecidedUi>
    </NextIntlClientProvider>,
  );

  return server;
}

const member = <ProjectMemberPage id="ada" renderTitle={() => false} />;
const dialog = page.getByRole("dialog").last();
const card = page.getByRole("region", { name: "Representation" });
const add = () => card.getByRole("button", { name: "Add representation" });
const button = (name: string | RegExp) => page.getByRole("button", { name });
const save = (name: string) => dialog.getByRole("button", { name, exact: true });
const closed = () => expect.element(page.getByRole("dialog")).not.toBeInTheDocument();

test(
  "a representation is added, changed, ended and removed, and a refused one stays in the dialog",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0009", "USER-FR-0013"], testcase: ["PEOPLE-TC-0202:Lv0HSqxY"] },
  },
  async () => {
    const server = open(member);
    server.addRepresentation.mockResolvedValueOnce(refused(403));

    await userEvent.click(add());
    await userEvent.fill(dialog.getByLabelText("Start date"), day(-5));
    await userEvent.click(save("Add"));
    await expect.element(dialog.getByRole("alert")).toMatchTextContent("or the project is archived");
    await expect.element(dialog.getByLabelText("Start date")).toHaveValue(day(-5));
    await userEvent.click(save("Add"));
    await closed();
    await expect.element(card.getByRole("listitem")).toMatchTextContent("North");
    expect(server.addRepresentation).toHaveBeenCalledTimes(2);

    expect(server.addRepresentation.mock.lastCall?.[0]).toMatchObject({
      organizationId: "north",
      startDate: day(-5),
      accessScope,
    });

    await userEvent.click(button(/^Edit dates: North/));
    await userEvent.fill(dialog.getByLabelText("End date (optional)"), day(30));
    await userEvent.click(save("Save"));
    await closed();
    expect(server.updateRepresentation.mock.lastCall?.[0]).toMatchObject({ endDate: day(30), version: 0 });

    await userEvent.click(button(/^End: North/));
    await userEvent.click(save("End"));
    await closed();
    expect(server.updateRepresentation.mock.lastCall?.[0]).toMatchObject({ endDate: day(0) });

    await userEvent.click(add());
    await userEvent.fill(dialog.getByLabelText("Start date"), day(5));
    await userEvent.click(save("Add"));
    await closed();
    // North is recorded for today, so the next one starts with the Organization that is free.
    await userEvent.click(button(/^Remove: West/));
    await userEvent.click(page.getByRole("alertdialog").getByRole("button", { name: "Remove" }));
    await expect.poll(() => card.getByRole("listitem").elements().length).toBe(1);
    expect(server.removeRepresentation).toHaveBeenCalledTimes(1);
  },
);

/** A member who represents one Organization. */
const recorded = () => createServer({ representations: [representation()] });

const causes = [
  {
    cause: "The membership ends on",
    change: (kept: Member) => {
      kept.memberships = [membership({ endDate: day(1) })];
    },
  },
  {
    cause: "Another representation of this organization already covers some of these days.",
    change: (kept: Member) => {
      kept.representations = [...kept.representations, representation({ id: "other", startDate: day(5) })];
    },
  },
  {
    cause: "North no longer takes part in the project or is archived.",
    change: (kept: Member) => {
      kept.organizations = [organization("north", "North", { participating: false }), west];
    },
  },
];

test(
  "a refused representation names the rule that it breaks and keeps what was entered",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0009"], testcase: ["PEOPLE-TC-0203:CZ-cDNFk"] },
  },
  async () => {
    for (const { cause, change } of causes) {
      const server = createServer();
      open(member, { server });
      await userEvent.click(add());

      // What happened meanwhile shows once the person is read again after the refusal.
      server.addRepresentation.mockImplementationOnce(async () => {
        change(server.member);

        return refused(409);
      });

      await userEvent.click(save("Add"));

      await expect.element(dialog.getByRole("alert")).toMatchTextContent(cause);
      await expect.element(dialog.getByRole("alert")).not.toMatchTextContent("meanwhile, or the project");
      await expect.element(dialog.getByLabelText("Start date")).toHaveValue(day(0));
      cleanup();
    }

    // One that was chosen instead of the preselected one stays chosen when it leaves, and nothing is saved for another.
    const leaving = createServer();
    open(member, { server: leaving });
    await userEvent.click(add());
    await userEvent.click(dialog.getByRole("combobox", { name: "Organization" }));
    await userEvent.click(page.getByRole("option", { name: "West (west)" }));

    leaving.addRepresentation.mockImplementationOnce(async () => {
      leaving.member.organizations = [north];

      return refused(409);
    });

    await userEvent.click(save("Add"));
    await expect.element(dialog.getByRole("alert")).toMatchTextContent("West no longer takes part");
    await expect.element(dialog.getByRole("combobox", { name: "Organization" })).toMatchTextContent("West");
    await expect.element(save("Add")).toBeDisabled();
    expect(leaving.addRepresentation).toHaveBeenCalledTimes(1);
    cleanup();

    const server = createServer({ representations: [representation()] });
    open(member, { server });
    await userEvent.click(button(/^Edit dates: North/));

    server.updateRepresentation.mockImplementationOnce(async () => {
      server.member.representations = [representation({ version: 1 })];

      return refused(409);
    });

    await userEvent.fill(dialog.getByLabelText("End date (optional)"), day(20));
    await userEvent.click(save("Save"));
    await expect.element(dialog.getByRole("alert")).toMatchTextContent("was changed meanwhile");
    await expect.element(dialog.getByLabelText("End date (optional)")).toHaveValue(day(20));
    // Saving stays off after an edit, so the reason stays too.
    await userEvent.fill(dialog.getByLabelText("End date (optional)"), day(21));
    await expect.element(dialog.getByRole("alert")).toMatchTextContent("was changed meanwhile");
    await expect.element(save("Save")).toBeDisabled();
  },
);

test.each([
  ["Asia/Ho_Chi_Minh", "2026-12-30T23:30:00Z"],
  ["America/Los_Angeles", "2026-12-31T02:00:00Z"],
])(
  "in %s only organizations that take part and are not archived are offered, from today in UTC",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0009"], testcase: ["PEOPLE-TC-0204:RIy2v_v7"] },
  },
  async (timeZone, now) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(now));
    browserIn(timeZone);

    open(member, {
      timeZone,
      server: createServer({
        organizations: [
          north,
          west,
          organization("east", "East", { archived: true }),
          organization("south", "South", { participating: false }),
        ],
      }),
    });

    await userEvent.click(add());
    await expect.element(dialog.getByLabelText("Start date")).toHaveValue(now.slice(0, 10));
    await userEvent.click(dialog.getByRole("combobox", { name: "Organization" }));

    await expect
      .poll(() =>
        page
          .getByRole("option")
          .elements()
          .map((option) => option.textContent),
      )
      .toEqual(["North (north)", "West (west)"]);
  },
);

test(
  "the card lists what is recorded and says that a member without any takes part independently",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0009", "USER-BR-0008"], testcase: ["PEOPLE-TC-0205:opfNGtq1"] },
  },
  async () => {
    const independent = "This person takes part independently.";

    open(member, {
      server: createServer({
        representations: [
          representation({ id: "newest", organizationId: "west", startDate: day(5), state: "UPCOMING" }),
          representation({ endDate: day(-2), state: "ENDED" }),
        ],
      }),
    });

    await expect.poll(() => card.getByRole("listitem").elements().length).toBe(2);
    await expect.element(card.getByRole("listitem").first()).toMatchTextContent("West");
    await expect.element(card.getByRole("listitem").first()).toMatchTextContent("Upcoming");
    await expect.element(card.getByRole("listitem").last()).toMatchTextContent("North");
    await expect.element(card.getByRole("listitem").last()).toMatchTextContent("Ended");
    await expect.element(card).not.toMatchTextContent(independent);
    cleanup();

    open(member);
    await expect.element(card).toMatchTextContent(independent);
    cleanup();

    const waiting = createServer();
    waiting.get.mockImplementation(() => new Promise(() => {}));
    open(member, { server: waiting });
    await expect.element(page.getByText(independent)).not.toBeInTheDocument();
    cleanup();

    const failing = createServer();
    failing.get.mockResolvedValue(refused(500) as never);
    open(member, { server: failing });
    await expect.element(page.getByRole("button", { name: "Try again" })).toBeVisible();
    await expect.element(page.getByText(independent)).not.toBeInTheDocument();
  },
);

test(
  "somebody without a membership is told to add one first and can then be recorded without a reload",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0009"], testcase: ["PEOPLE-TC-0206:9t-ZDOLI"] },
  },
  async () => {
    open(member, { server: createServer({ memberships: [] }) });

    await expect.element(card).toMatchTextContent("Add a membership first.");
    await expect.element(add()).not.toBeInTheDocument();
    await userEvent.click(button("Add membership"));
    await userEvent.click(save("Add"));
    await closed();

    await expect.element(add()).toBeVisible();
  },
);

test(
  "ending a membership says that a representation ends with it only for somebody who has one",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0009", "USER-AC-0021"], testcase: ["PEOPLE-TC-0207:JP3aKqGr"] },
  },
  async () => {
    const warning = "The representation of this person ends with the membership.";
    const memberships = page.getByRole("region", { name: "Membership" });

    for (const representations of [[], [representation({ endDate: day(-2), state: "ENDED" })]]) {
      open(member, { server: createServer({ representations }) });
      await userEvent.click(memberships.getByRole("button", { name: /^End: / }));
      await expect.element(dialog).toMatchTextContent("End membership");
      await expect.element(dialog).not.toMatchTextContent(warning);
      cleanup();
    }

    open(member, { server: createServer({ representations: [representation()] }) });
    await userEvent.click(memberships.getByRole("button", { name: /^End: / }));
    await expect.element(dialog).toMatchTextContent(warning);
    await userEvent.click(save("End"));
    await closed();

    await expect.element(card.getByRole("listitem")).toMatchTextContent(" to ");
    cleanup();

    // A representation that has started keeps at least one day, which the dialog says before anything is sent.
    const server = createServer({ representations: [representation()] });
    open(member, { server });
    await userEvent.click(memberships.getByRole("button", { name: /^End: / }));
    await userEvent.fill(dialog.getByLabelText("Last day"), day(-50));
    await expect.element(dialog.getByRole("alert").last()).toMatchTextContent("would have no day left");
    await expect.element(save("End")).toBeDisabled();
    expect(server.updateMembership).not.toHaveBeenCalled();
  },
);

test(
  "each action is offered only to who may use it, and none in an archived project",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0009", "USER-UI-0008"], testcase: ["PEOPLE-TC-0208:Grt5WRt7"] },
  },
  async () => {
    const action = () => card.getByRole("button");

    open(member, { server: recorded(), denied: ["project-members.actions.manage-representations"] });
    await expect.element(card.getByRole("listitem")).toMatchTextContent("North");
    await expect.element(action()).not.toBeInTheDocument();
    await expect.element(button("Add membership")).toBeVisible();
    cleanup();

    open(member, { server: recorded(), denied: ["project-members.actions.manage-memberships"] });
    await expect.element(add()).toBeVisible();
    await expect.element(button("Add membership")).not.toBeInTheDocument();
    cleanup();

    open(member, { server: recorded(), readOnly: true });
    await expect.element(card.getByRole("listitem")).toMatchTextContent("North");
    await expect.element(action()).not.toBeInTheDocument();
  },
);

test(
  "the list names the organizations that each member represents today",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0008", "USER-BR-0008"], testcase: ["PEOPLE-TC-0214:eflow_UH"] },
  },
  async () => {
    const server = createServer();

    server.list.mockResolvedValue(
      ok([
        { ...ada, membership: "CURRENT", represents: [north, west] },
        { userId: "alan", username: "alan", displayName: "Alan Turing", membership: "CURRENT", represents: [] },
      ]) as never,
    );

    open(<ProjectMembers mayFindPeople />, { server });

    await expect.element(page.getByRole("row", { name: /Ada Lovelace/ })).toMatchTextContent("North, West");
    await expect.element(page.getByRole("row", { name: /Alan Turing/ })).toMatchTextContent("—");
  },
);

test(
  "a save without an answer does not report success and never records twice",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0009", "USER-BR-0007"], testcase: ["PEOPLE-TC-0210:SHwxqHqS"] },
  },
  async () => {
    const server = createServer();
    open(member, { server });
    await userEvent.click(add());

    // The server stored it, and its answer was lost.
    server.addRepresentation.mockImplementationOnce(async ({ organizationId, startDate }) => {
      server.member.representations = [representation({ organizationId: organizationId!, startDate })];

      return refused(502);
    });

    await userEvent.click(save("Add"));

    await expect.element(dialog.getByRole("alert")).toMatchTextContent("The result is unknown");
    await expect.element(save("Add")).toBeDisabled();
    expect(server.addRepresentation).toHaveBeenCalledTimes(1);
    cleanup();

    const slow = createServer();
    const held = Promise.withResolvers<object>();
    slow.addRepresentation.mockImplementationOnce(() => held.promise);
    open(member, { server: slow });
    await userEvent.click(add());
    await userEvent.click(save("Add"));
    await expect.element(button("Saving…")).toBeDisabled();
    expect(slow.addRepresentation).toHaveBeenCalledTimes(1);
    held.resolve(ok(representation()));
    await closed();
  },
);

/** Gives a control the focus without a pointer. WebKit does not tab to buttons, so a form is sent from a field. */
async function focusOn(target: ReturnType<typeof button>) {
  await expect.element(target).toBeVisible();
  (target.element() as HTMLElement).focus();
  await expect.element(target).toHaveFocus();
}

test(
  "the dialogs of a representation work by keyboard alone and return the focus",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0009"], testcase: ["PEOPLE-TC-0211:d62PoonK"] },
  },
  async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-06-15T12:00:00Z"));

    const server = open(member, {
      server: createServer({
        organizations: [north, west, organization("east", "East"), organization("south", "South")],
        representations: [
          representation(),
          representation({ id: "planned", organizationId: "west", startDate: day(30), state: "UPCOMING" }),
        ],
      }),
    });

    for (const name of [/^Edit dates: North/, /^End: North/, /^Add representation/]) {
      await focusOn(button(name));
      await userEvent.keyboard("{Enter}");
      await expect.element(dialog).toBeVisible();
      await userEvent.keyboard("{Escape}");
      await closed();
      await expect.element(button(name)).toHaveFocus();
    }

    // Add: the organization is chosen and the dialog is submitted without a pointer.
    await userEvent.keyboard("{Enter}");
    await focusOn(dialog.getByRole("combobox", { name: "Organization" }));
    await userEvent.keyboard("{Enter}");
    // The list opens on the chosen one, and each key is pressed once the focus has arrived.
    await expect.element(page.getByRole("option", { name: "East (east)" })).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    await expect.element(page.getByRole("option", { name: "South (south)" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect.element(dialog.getByRole("combobox", { name: "Organization" })).toMatchTextContent("South");
    await focusOn(dialog.getByLabelText("End date (optional)"));
    await userEvent.keyboard("{Enter}");
    await closed();
    expect(server.addRepresentation).toHaveBeenCalledTimes(1);
    await expect.element(add()).toHaveFocus();
    expect(server.addRepresentation.mock.lastCall?.[0]).toMatchObject({ organizationId: "south" });

    // Edit: a last day is entered and sent from its field. Older WebKit has no arrow keys on a date.
    await focusOn(button(/^Edit dates: North/).first());
    await userEvent.keyboard("{Enter}");
    await focusOn(dialog.getByLabelText("End date (optional)"));
    await userEvent.fill(dialog.getByLabelText("End date (optional)"), day(60));
    await userEvent.keyboard("{Enter}");
    await closed();
    expect(server.updateRepresentation).toHaveBeenCalledTimes(1);
    await expect.element(button(/^Edit dates: North/).first()).toHaveFocus();

    await focusOn(button(/^End: North/).first());
    await userEvent.keyboard("{Enter}");
    await focusOn(dialog.getByLabelText("Last day"));
    await userEvent.keyboard("{Enter}");
    await closed();
    expect(server.updateRepresentation).toHaveBeenCalledTimes(2);
    // Ending takes its button away, so the focus stays with the record.
    await expect.element(button(/^Edit dates: North/).first()).toHaveFocus();

    const confirmation = page.getByRole("alertdialog");
    await focusOn(button(/^Remove: West/));
    await userEvent.keyboard("{Enter}");
    await expect.element(confirmation).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect.element(confirmation).not.toBeInTheDocument();
    await expect.element(button(/^Remove: West/)).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await focusOn(confirmation.getByRole("button", { name: "Remove" }));
    await userEvent.keyboard("{Enter}");
    await expect.element(confirmation).not.toBeInTheDocument();
    expect(server.removeRepresentation).toHaveBeenCalledTimes(1);
    // The removed record took its buttons along, so the focus goes to a control that is still on the card.
    await expect.poll(() => card.element().contains(document.activeElement)).toBe(true);
    expect(document.activeElement?.tagName).toBe("BUTTON");
  },
);

test(
  "on a narrow screen each member's row shows the membership and every represented Organization",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Touch],
    meta: { requirement: ["USER-UI-0008", "USER-UI-0009"], testcase: ["REPRESENTATION-TC-0001:5pZmsGiK"] },
  },
  async () => {
    await page.viewport(390, 844);

    const represents = [
      organization("long-words", "Northern " + "International ".repeat(12) + "Holdings"),
      organization("one-word", "W".repeat(200)),
    ];

    const server = createServer();
    server.list.mockResolvedValue(ok([{ ...ada, membership: "CURRENT", represents }]) as never);

    try {
      open(<ProjectMembers mayFindPeople />, { server });

      const row = page.getByRole("listitem").filter({ hasText: "Ada Lovelace" });
      await expect.element(row).toBeVisible();
      await expect.element(row.getByText("Member", { exact: true })).toBeVisible();

      const organizations = row.getByText("Represents", { exact: false }).first().element().closest("p")!;

      for (const { name } of represents) {
        expect(organizations.textContent).toContain(name);
      }

      expect(organizations.scrollWidth).toBeLessThanOrEqual(organizations.clientWidth);
      expect(organizations.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth);
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    } finally {
      await page.viewport(1024, 768);
    }
  },
);

const membershipCard = page.getByRole("region", { name: "Membership" });

async function changeMembership(button: RegExp, fields: Record<string, string>) {
  await userEvent.click(membershipCard.getByRole("button", { name: button }));

  for (const [label, value] of Object.entries(fields)) {
    await userEvent.fill(dialog.getByLabelText(label), value);
  }
}

test.each([
  {
    given: "a Current representation",
    representations: [representation()],
    button: /^Edit dates: /,
    fields: { "End date (optional)": day(10) },
    says: "The representation of this person is shortened to the new dates.",
    saves: true,
  },
  {
    given: "an Upcoming representation",
    representations: [representation({ startDate: day(5), state: "UPCOMING" })],
    button: /^End: /,
    fields: {},
    says: "A representation that has not started is removed.",
    saves: true,
  },
  {
    given: "an Ended representation",
    representations: [representation({ startDate: day(-30), endDate: day(-20), state: "ENDED" })],
    button: /^Edit dates: /,
    fields: { "Start date": day(-5) },
    says: "A representation that has started would have no day left.",
    saves: false,
  },
  {
    given: "no representation",
    representations: [],
    button: /^Edit dates: /,
    fields: { "End date (optional)": day(10) },
    says: undefined,
    saves: true,
  },
])(
  "the dialog of a membership says what happens to $given before anything is saved",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0009", "USER-BR-0008"], testcase: ["REPRESENTATION-TC-0003:p0_OVryF"] },
  },
  async ({ representations, button, fields, says, saves }) => {
    const server = createServer({ representations });
    open(member, { server });
    await changeMembership(button, fields as Record<string, string>);

    const confirm = dialog.getByRole("button", { name: /^(Save|End)$/ });

    if (says) {
      await expect.element(dialog).toMatchTextContent(says);
    } else {
      await expect.element(confirm).toBeEnabled();
      await expect.element(dialog).not.toMatchTextContent(/representation/i);
    }

    await (saves ? expect.element(confirm).toBeEnabled() : expect.element(confirm).toBeDisabled());

    expect(server.updateMembership).not.toHaveBeenCalled();
  },
);

test(
  "removing an Upcoming membership says that its representations go too, and Cancel keeps both",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0009"], testcase: ["REPRESENTATION-TC-0004:xLZps394"] },
  },
  async () => {
    const removeMembership = vi.fn();

    const server = Object.assign(
      createServer({
        memberships: [membership({ startDate: day(10), state: "UPCOMING" })],
        representations: [representation({ startDate: day(10), state: "UPCOMING" })],
      }),
      { removeMembership },
    );

    open(member, { server });
    await userEvent.click(membershipCard.getByRole("button", { name: /^Remove: / }));

    const confirmation = page.getByRole("alertdialog");
    await expect.element(confirmation).toMatchTextContent("Its representations are removed too.");
    await userEvent.click(confirmation.getByRole("button", { name: "Cancel" }));

    await expect.element(confirmation).not.toBeInTheDocument();
    await expect.element(membershipCard.getByRole("listitem")).toMatchTextContent("Upcoming");
    await expect.element(card.getByRole("listitem")).toMatchTextContent("North");
    expect(removeMembership).not.toHaveBeenCalled();
  },
);
