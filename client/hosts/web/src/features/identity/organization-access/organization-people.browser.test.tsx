import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { cleanup, render } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { useEffect, useState, type ReactNode } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { WorkOrganizationContext } from "#/internal/runtime/organization/work-organization.ts";
import { DecidedUi } from "#/test/AllowedUi.tsx";
import english from "../../../../messages/en.json";
import { AccessPlaceContext } from "../access-resource/access-place.ts";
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

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const acme = "11111111-1111-4111-8111-111111111111";
const globex = "22222222-2222-4222-8222-222222222222";
const accessScope = { organizationId: acme };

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
const team = { id: "team", code: "team", displayName: "Support team" };
const writer = { id: "writer", code: "writer", displayName: "Writer" };

const ada = {
  userId: "ada",
  username: "ada.l",
  displayName: "Ada Lovelace",
  membership: "CURRENT",
  engagements: ["EMPLOYEE"],
  groups: [team],
  roles: [writer],
};

const held = {
  userId: "ada",
  groups: { assigned: [team], inherited: [] },
  roles: { assigned: [writer], inherited: [] },
};

const nothingHeld = { userId: "ada", groups: { assigned: [], inherited: [] }, roles: { assigned: [], inherited: [] } };

const record = (id: string, state: string, more: object = {}) => ({
  id,
  startDate: state === "UPCOMING" ? "2099-01-01" : "2000-01-01",
  ...(state === "ENDED" && { endDate: "2000-12-31" }),
  state,
  version: 0,
  ...more,
});

const recorded = (memberships: object[] = [], engagements: object[] = [], name = "Ada Lovelace") => ({
  userId: "ada",
  username: "ada.l",
  displayName: name,
  memberships,
  engagements,
});

const grantsOf = (access: object = held) => ({ get: async () => ok(access), list: async () => ok([ada]) });

interface Setup {
  denied?: readonly string[];
  readOnly?: boolean;
  timeZone?: string;
}

/** Stands for the refresh that finds out that the Organization was archived while a page is open. */
let archive = () => {};
/** Stands for choosing another Organization, which mounts its pages anew. */
let switchTo = (_organizationId: string) => {};

function Place({ children, readOnly: archived }: { children: ReactNode; readOnly: boolean }) {
  const [readOnly, setReadOnly] = useState(archived);
  const [organizationId, setOrganizationId] = useState(acme);

  useEffect(() => {
    archive = () => setReadOnly(true);
    switchTo = setOrganizationId;
  }, []);

  return (
    <WorkOrganizationContext key={organizationId} value={{ id: organizationId, key: "acme", readOnly }}>
      <AccessPlaceContext value={{ organizationId, readOnly }}>
        <DialogScope>{children}</DialogScope>
      </AccessPlaceContext>
    </WorkOrganizationContext>
  );
}

function open(children: ReactNode, sdk: Record<string, unknown>, setup: Setup = {}) {
  render(
    <NextIntlClientProvider locale="en" messages={english} timeZone={setup.timeZone ?? "UTC"}>
      <DecidedUi denied={setup.denied ?? []}>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <SDKProvider sdk={sdk as never}>
            <Place readOnly={setup.readOnly ?? false}>{children}</Place>
          </SDKProvider>
        </QueryClientProvider>
      </DecidedUi>
    </NextIntlClientProvider>,
  );
}

const person = <PersonAccess id="ada" userId="me" />;
const memberships = (options?: { exact: boolean }) => page.getByRole("region", { name: "Membership", ...options });
const engagements = (options?: { exact: boolean }) => page.getByRole("region", { name: "Engagements", ...options });
const access = () => page.getByRole("region", { name: "Access" });

test.each([
  ["CURRENT", ["EMPLOYEE"], "Member", "Employee"],
  ["UPCOMING", [], "Upcoming", "—"],
  ["ENDED", ["PARTNER"], "Former member", "Partner"],
  [undefined, ["CONTRACTOR", "GUEST"], "—", "ContractorGuest"],
])(
  "the list shows membership %s with engagements %s",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0008"], testcase: ["PEOPLE-TC-0133:qFvBuR7X"] },
  },
  async (membership, types, shown, shownTypes) => {
    open(<OrganizationPeople mayFindPeople />, {
      organizationPeople: {
        list: async () => ok([{ ...ada, membership, engagements: types, groups: undefined, roles: undefined }]),
      },
    });

    const row = page.getByRole("row", { name: /Ada Lovelace/ });
    await expect.element(row).toMatchTextContent(`ada.l${shown}${shownTypes}`);
  },
);

const parts = {
  memberships: "organization-people.detail.memberships",
  engagements: "organization-people.detail.engagements",
  access: "organization-people.detail.access",
  changeAccess: "organization-people.actions.edit",
  changeMemberships: "organization-people.actions.manage-memberships",
  changeEngagements: "organization-people.actions.manage-engagements",
};

const meta0134 = {
  requirement: ["USER-UI-0008", "AUTHORIZATION-BR-0039"],
  testcase: ["PEOPLE-TC-0134:G7gLF9PA"],
};

test.each([
  ["memberships", /Membership/, /Member/],
  ["engagements", /Engagement/, /Employee/],
  ["access", /Groups|Roles/, /Support team|Writer/],
] as const)(
  "%s that UI Statements do not show are neither in the list nor on the page",
  { tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine], meta: meta0134 },
  async (part, header, value) => {
    const sdk = {
      grants: grantsOf(),
      organizationPeople: {
        list: async () => ok([ada]),
        get: async () => ok(recorded([record("m1", "CURRENT")], [record("e1", "CURRENT")])),
      },
    };

    open(<OrganizationPeople mayFindPeople />, sdk, { denied: [parts[part]] });
    await expect.element(page.getByRole("link", { name: "Ada Lovelace" })).toBeVisible();
    await expect.element(page.getByRole("columnheader", { name: header, exact: false })).not.toBeInTheDocument();
    await expect.element(page.getByRole("cell", { name: value, exact: false })).not.toBeInTheDocument();
    cleanup();

    open(person, sdk, { denied: [parts[part]] });
    await expect.element(page.getByRole("heading", { name: "Ada Lovelace" })).toBeVisible();
    const regions = { memberships: memberships(), engagements: engagements(), access: access() };

    for (const [name, region] of Object.entries(regions)) {
      await (name === part
        ? expect.element(region).not.toBeInTheDocument()
        : expect.element(region).toBeInTheDocument());
    }
  },
);

test(
  "actions that UI Statements do not show are not offered",
  { tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine], meta: meta0134 },
  async () => {
    const sdk = {
      grants: grantsOf(),
      organizationPeople: {
        list: async () => ok([ada]),
        get: async () => ok(recorded([record("m1", "CURRENT")], [record("e1", "UPCOMING")])),
      },
    };

    const denied = [parts.changeAccess, parts.changeMemberships, parts.changeEngagements];
    open(<OrganizationPeople mayFindPeople />, sdk, { denied });
    await expect.element(page.getByRole("link", { name: "Ada Lovelace" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Add person", exact: false })).not.toBeInTheDocument();
    cleanup();

    open(person, sdk, { denied });
    await expect.element(memberships()).toBeVisible();
    await expect.element(memberships().getByRole("button")).not.toBeInTheDocument();
    await expect.element(engagements().getByRole("button")).not.toBeInTheDocument();
    await expect.element(page.getByRole("button", { name: "Save changes", exact: false })).not.toBeInTheDocument();
  },
);

test(
  "nothing of the earlier Organization is shown after switching, also when its answer is late",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0008", "USER-FR-0011"], testcase: ["PEOPLE-TC-0135:Py3jbB5-"] },
  },
  async () => {
    const late = Promise.withResolvers<unknown>();

    const list = vi.fn(async ({ accessScope: scope }: { accessScope: { organizationId: string } }) =>
      scope.organizationId === acme ? late.promise : ok([{ ...ada, displayName: "Globex person" }]),
    );

    open(<OrganizationPeople mayFindPeople />, { organizationPeople: { list } });
    await expect.poll(() => list.mock.calls.length).toBe(1);

    switchTo(globex);
    await expect.element(page.getByRole("link", { name: "Globex person" })).toBeVisible();
    late.resolve(ok([ada]));
    await new Promise((resolve) => setTimeout(resolve, 300));
    await expect.element(page.getByRole("link", { name: "Globex person" })).toBeVisible();
    await expect.element(page.getByRole("link", { name: "Ada Lovelace", exact: false })).not.toBeInTheDocument();
    cleanup();

    const lateRecords = Promise.withResolvers<unknown>();

    const get = vi.fn(async ({ accessScope: scope }: { accessScope: { organizationId: string } }) =>
      scope.organizationId === acme ? lateRecords.promise : ok(recorded([], [], "Ada at Globex")),
    );

    open(person, { grants: grantsOf(nothingHeld), organizationPeople: { get } });
    await expect.poll(() => get.mock.calls.length).toBe(1);

    switchTo(globex);
    await expect.element(page.getByRole("heading", { name: "Ada at Globex" })).toBeVisible();
    lateRecords.resolve(ok(recorded([record("m1", "CURRENT")])));
    await new Promise((resolve) => setTimeout(resolve, 300));
    await expect.element(memberships()).toMatchTextContent("No membership is recorded.");
  },
);

const grace = { id: "grace", username: "grace", displayName: "Grace Hopper" };

test.each([
  ["may list People", true],
  ["may not list People", false],
])(
  "Add person opens the chosen person's page for a manager who %s",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0008", "USER-AC-0018"], testcase: ["PEOPLE-TC-0140:ouvIJugp"] },
  },
  async (_, mayFindPeople) => {
    const lookup = vi.fn(async () => ok({ userId: "grace", username: "grace", displayName: "Grace Hopper" }));

    open(<OrganizationPeople mayFindPeople={mayFindPeople} />, {
      organizationPeople: { list: async () => ok([ada]), lookup },
      users: { list: async () => ok([grace]) },
    });

    await userEvent.click(page.getByRole("button", { name: "Add person" }));

    if (mayFindPeople) {
      await expect.element(page.getByRole("textbox", { name: "Username", exact: false })).not.toBeInTheDocument();
      await userEvent.click(page.getByRole("checkbox", { name: /Grace Hopper/ }));
      await userEvent.click(page.getByRole("button", { name: "Done" }));
    } else {
      await userEvent.fill(page.getByRole("textbox", { name: "Username" }), " grace ");
      await userEvent.click(page.getByRole("button", { name: "Continue" }));
    }

    await expect.poll(() => push.mock.calls).toEqual([["/org/acme/members/grace"]]);
    expect(lookup.mock.calls).toEqual(mayFindPeople ? [] : [[{ username: "grace", accessScope }]]);
  },
);

test(
  "a username that is not found is kept, and a failed request is told apart and can be tried again",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0008", "USER-FR-0012"], testcase: ["PEOPLE-TC-0141:JCWgxQDK"] },
  },
  async () => {
    const lookup = vi
      .fn()
      .mockResolvedValueOnce(refused(404))
      .mockResolvedValueOnce(refused(500))
      .mockResolvedValue(ok({ userId: "grace", username: "grace", displayName: "Grace Hopper" }));

    open(<OrganizationPeople mayFindPeople={false} />, {
      organizationPeople: { list: async () => ok([ada]), lookup },
    });

    await userEvent.click(page.getByRole("button", { name: "Add person" }));
    const username = page.getByRole("textbox", { name: "Username" });
    const submit = page.getByRole("button", { name: "Continue" });
    await userEvent.fill(username, "grace");

    await userEvent.click(submit);
    await expect.element(page.getByRole("alert")).toHaveTextContent("No active account has this username.");
    await expect.element(username).toHaveValue("grace");

    await userEvent.click(submit);
    await expect.element(page.getByRole("alert")).not.toMatchTextContent("No active account has this username.");
    await expect.element(page.getByRole("alert")).toBeVisible();
    await expect.element(username).toHaveValue("grace");

    await userEvent.click(submit);
    await expect.poll(() => push.mock.calls).toEqual([["/org/acme/members/grace"]]);
  },
);

const addDialog = (options?: { exact: boolean }) => page.getByRole("dialog", { name: "Add membership", ...options });
const addMembershipButton = () => memberships().getByRole("button", { name: "Add membership" });
const submitAdd = () => addDialog().getByRole("button", { name: "Add" });

test(
  "a refused record keeps every entered value and the reason, and is saved once after a correction",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0008"], testcase: ["PEOPLE-TC-0143:3ozsurC7"] },
  },
  async () => {
    const addMembership = vi.fn().mockResolvedValueOnce(refused(409)).mockResolvedValue(ok({}));

    open(person, {
      grants: grantsOf(),
      organizationPeople: { get: async () => ok(recorded()), addMembership },
    });

    await userEvent.click(addMembershipButton());
    await userEvent.fill(addDialog().getByLabelText("Start date"), "2030-01-01");
    await userEvent.fill(addDialog().getByLabelText("End date (optional)"), "2030-06-30");
    await userEvent.click(submitAdd());

    await expect.element(addDialog().getByRole("alert")).toMatchTextContent("overlap another record");
    await expect.element(addDialog().getByLabelText("Start date")).toHaveValue("2030-01-01");
    await expect.element(addDialog().getByLabelText("End date (optional)")).toHaveValue("2030-06-30");

    await userEvent.fill(addDialog().getByLabelText("Start date"), "2030-02-01");
    await userEvent.click(submitAdd());
    await expect.element(addDialog({ exact: false })).not.toBeInTheDocument();
    expect(addMembership).toHaveBeenCalledTimes(2);
  },
);

test(
  "a save without an answer is not reported as done, and trying again never shows the record twice",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0008", "USER-BR-0007"], testcase: ["PEOPLE-TC-0144:6afTu-ts"] },
  },
  async () => {
    let stored: object[] = [];

    const addMembership = vi.fn(async () => {
      // The server saves the first request, but its answer never arrives. The next one overlaps.
      if (stored.length === 0) {
        stored = [record("m1", "CURRENT")];
        throw new TypeError("Failed to fetch");
      }

      return refused(409);
    });

    open(person, {
      grants: grantsOf(),
      organizationPeople: { get: async () => ok(recorded(stored)), addMembership },
    });

    await userEvent.click(addMembershipButton());
    await userEvent.click(submitAdd());
    await expect.element(addDialog().getByRole("alert")).toMatchTextContent("The result is unknown");
    await expect.element(addDialog().getByRole("alert")).not.toMatchTextContent("Nothing was saved");

    await userEvent.click(submitAdd());
    await expect.element(addDialog().getByRole("alert")).toMatchTextContent("overlap another record");
    await userEvent.click(addDialog().getByRole("button", { name: "Cancel" }));
    await expect.poll(() => memberships().getByRole("listitem").elements()).toHaveLength(1);
  },
);

test(
  "pressing Save twice quickly sends one request",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0008"], testcase: ["PEOPLE-TC-0145:wre5hNfK"] },
  },
  async () => {
    const answer = Promise.withResolvers<unknown>();
    const addMembership = vi.fn(async () => answer.promise);

    open(person, {
      grants: grantsOf(),
      organizationPeople: { get: async () => ok(recorded()), addMembership },
    });

    await userEvent.click(addMembershipButton());
    const submit = submitAdd().element() as HTMLButtonElement;
    submit.click();
    submit.click();
    await expect.element(addDialog().getByRole("button", { name: "Saving…" })).toBeDisabled();
    answer.resolve(ok({}));
    await expect.element(addDialog({ exact: false })).not.toBeInTheDocument();
    expect(addMembership).toHaveBeenCalledOnce();
  },
);

test.each([
  ["an earlier day", "2001-01-01", "ENDED", "no longer a member but still has access"],
  ["a day to come", "2090-01-01", "CURRENT", "keeps that access until you remove it"],
])(
  "ending a membership on %s says that the access stays, before and after",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0008", "USER-AC-0017"], testcase: ["PEOPLE-TC-0146:G46KDU56"] },
  },
  async (_, lastDay, state, afterwards) => {
    let membership = record("m1", "CURRENT");

    const updateMembership = vi.fn(async () => {
      membership = record("m1", state, { endDate: lastDay });

      return ok({});
    });

    open(person, {
      grants: grantsOf(),
      organizationPeople: { get: async () => ok(recorded([membership])), updateMembership },
    });

    await expect.element(memberships()).not.toMatchTextContent("still has access");

    await userEvent.click(memberships().getByRole("button", { name: /^End: / }));
    const dialog = page.getByRole("dialog", { name: "End membership" });
    await expect.element(dialog).toMatchTextContent("keeps that access until you remove it");
    await userEvent.fill(dialog.getByLabelText("Last day"), lastDay);
    await userEvent.click(dialog.getByRole("button", { name: "End" }));

    await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(memberships()).toMatchTextContent(afterwards);

    expect(updateMembership.mock.calls).toEqual([
      [{ userId: "ada", accessScope, recordId: "m1", version: 0, startDate: "2000-01-01", endDate: lastDay }],
    ]);
  },
);

test.each([
  ["Asia/Ho_Chi_Minh", "2026-12-30T23:30:00Z", "2026-12-30", "CURRENT", "Current", "Dec 30, 2026"],
  ["Asia/Ho_Chi_Minh", "2026-12-30T23:30:00Z", "2026-12-31", "UPCOMING", "Upcoming", "Dec 31, 2026"],
  ["America/Los_Angeles", "2026-12-31T02:00:00Z", "2026-12-31", "CURRENT", "Current", "Dec 31, 2026"],
  ["America/Los_Angeles", "2026-12-31T02:00:00Z", "2027-01-01", "UPCOMING", "Upcoming", "Jan 1, 2027"],
])(
  "in %s at %s a membership from %s is sent and shown with that date",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0008", "USER-BR-0007"], testcase: ["PEOPLE-TC-0147:2jIgialO"] },
  },
  async (timeZone, now, start, state, label, shown) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(now));
    let stored: object[] = [];

    const addMembership = vi.fn(async ({ startDate }: { startDate: string }) => {
      stored = [{ id: "m1", startDate, state, version: 0 }];

      return ok({});
    });

    open(
      person,
      { grants: grantsOf(), organizationPeople: { get: async () => ok(recorded(stored)), addMembership } },
      { timeZone },
    );

    await userEvent.click(addMembershipButton());
    // The suggested start date is today in UTC, whatever the zone says.
    await expect.element(addDialog().getByLabelText("Start date")).toHaveValue(now.slice(0, 10));
    await userEvent.fill(addDialog().getByLabelText("Start date"), start);
    await userEvent.click(submitAdd());

    await expect.element(addDialog({ exact: false })).not.toBeInTheDocument();
    expect(addMembership.mock.lastCall?.[0]).toMatchObject({ startDate: start });
    await expect.element(memberships()).toMatchTextContent(`From ${shown}, no end date`);
    await expect.element(memberships()).toMatchTextContent(label);
  },
);

test(
  "Remove is offered for an Upcoming record only, and explains when the record has started meanwhile",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0008", "USER-BR-0007"], testcase: ["PEOPLE-TC-0148:3A6_SuDZ"] },
  },
  async () => {
    let membership = record("m1", "UPCOMING");

    const removeMembership = vi.fn(async () => {
      membership = record("m1", "CURRENT");

      return refused(409);
    });

    open(person, {
      grants: grantsOf(),
      organizationPeople: {
        get: async () => ok(recorded([membership], [record("e1", "CURRENT"), record("e2", "ENDED")])),
        removeMembership,
      },
    });

    await expect.element(engagements()).toBeVisible();
    await expect.element(engagements().getByRole("button", { name: "Remove", exact: false })).not.toBeInTheDocument();

    await userEvent.click(memberships().getByRole("button", { name: /^Remove\b/ }));
    const confirmation = page.getByRole("alertdialog", { name: "Remove this membership?" });
    await userEvent.click(confirmation.getByRole("button", { name: "Remove" }));

    await expect.element(confirmation).toMatchTextContent("The record was not removed");
    await expect.element(confirmation).toMatchTextContent("has started, so it cannot be removed. End it instead.");
    await userEvent.click(confirmation.getByRole("button", { name: "Cancel" }));
    await expect.element(memberships()).toMatchTextContent("Current");
    await expect.element(memberships().getByRole("button", { name: "Remove", exact: false })).not.toBeInTheDocument();
  },
);

test(
  "an archived Organization offers no action, and an open dialog keeps its values and says why",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0008", "WORKSPACE-FR-0004"], testcase: ["PEOPLE-TC-0149:fgfgW5t6"] },
  },
  async () => {
    open(person, {
      grants: grantsOf(),
      organizationPeople: {
        get: async () => ok(recorded([record("m1", "CURRENT")], [record("e1", "UPCOMING")])),
        addMembership: async () => refused(403),
      },
    });

    await userEvent.click(addMembershipButton());
    await userEvent.fill(addDialog().getByLabelText("Start date"), "2030-01-01");

    archive();
    await userEvent.click(submitAdd());

    await expect.element(addDialog().getByRole("alert")).toMatchTextContent("or the organization is archived");
    await expect.element(addDialog().getByLabelText("Start date")).toHaveValue("2030-01-01");
    await userEvent.click(addDialog().getByRole("button", { name: "Cancel" }));
    await expect.element(memberships()).toMatchTextContent("Current");
    await expect.element(memberships().getByRole("button")).not.toBeInTheDocument();
    await expect.element(engagements().getByRole("button")).not.toBeInTheDocument();
    cleanup();

    open(
      <OrganizationPeople mayFindPeople />,
      { organizationPeople: { list: async () => ok([ada]) } },
      {
        readOnly: true,
      },
    );

    await expect.element(page.getByRole("link", { name: "Ada Lovelace" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Add person", exact: false })).not.toBeInTheDocument();
  },
);

const meta0150 = { requirement: ["USER-UI-0008"], testcase: ["PEOPLE-TC-0150:YdxcIX48"] };

test(
  "loading, no record, refused and failed records are told apart",
  { tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine], meta: meta0150 },
  async () => {
    const answer = Promise.withResolvers<unknown>();
    const get = vi.fn().mockReturnValueOnce(answer.promise).mockResolvedValue(ok(recorded()));
    open(person, { grants: grantsOf(), organizationPeople: { get } });
    await expect.element(page.getByRole("status", { name: "Loading access…" })).toBeInTheDocument();

    answer.resolve(refused(500));
    await expect.element(memberships().getByRole("alert")).toBeVisible();
    await expect.element(engagements().getByRole("alert")).toBeVisible();
    // The access card stays usable while the records cannot be read.
    await expect.element(access().getByRole("button", { name: "Remove Support team" })).toBeInTheDocument();

    await userEvent.click(memberships().getByRole("button", { name: "Try again" }));
    await expect.element(memberships()).toMatchTextContent("No membership is recorded.");
    await expect.element(engagements()).toMatchTextContent("No engagement is recorded.");
    cleanup();

    open(person, { grants: grantsOf(), organizationPeople: { get: async () => refused(403) } });
    await expect.element(access()).toBeVisible();
    await expect.element(memberships({ exact: false })).not.toBeInTheDocument();
    await expect.element(engagements({ exact: false })).not.toBeInTheDocument();
  },
);

test(
  "a failed access card leaves the record cards usable",
  { tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine], meta: meta0150 },
  async () => {
    const get = vi.fn().mockResolvedValueOnce(refused(500)).mockResolvedValue(ok(held));

    open(person, {
      grants: { get, list: async () => ok([ada]) },
      organizationPeople: { get: async () => ok(recorded([record("m1", "CURRENT")])) },
    });

    await expect.element(access().getByRole("alert")).toBeVisible();
    await expect.element(memberships().getByRole("button", { name: "Add membership" })).toBeVisible();

    await userEvent.click(access().getByRole("button", { name: "Try again" }));
    await expect.element(access().getByRole("button", { name: "Remove Support team" })).toBeInTheDocument();
  },
);

test(
  "the dialogs of a record work by keyboard alone and return the focus",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0008"], testcase: ["PEOPLE-TC-0151:G4xTQ4ib"] },
  },
  async () => {
    const addMembership = vi.fn(async () => ok({}));
    open(person, { grants: grantsOf(), organizationPeople: { get: async () => ok(recorded()), addMembership } });
    await expect.element(addMembershipButton()).toBeVisible();
    const opener = addMembershipButton().element() as HTMLButtonElement;

    opener.focus();
    await userEvent.keyboard("{Enter}");
    await expect.element(addDialog()).toBeVisible();
    await userEvent.keyboard("{Escape}");
    await expect.element(addDialog({ exact: false })).not.toBeInTheDocument();
    await expect.poll(() => document.activeElement).toBe(opener);

    await userEvent.keyboard("{Enter}");
    await expect.element(addDialog()).toBeVisible();

    // Opening moves the focus into the dialog. The form is sent from a field, as WebKit does not tab to buttons.
    await expect.poll(() => addDialog().element().contains(document.activeElement)).toBe(true);
    (addDialog().getByLabelText("End date (optional)").element() as HTMLInputElement).focus();
    await userEvent.keyboard("{Enter}");
    await expect.element(addDialog({ exact: false })).not.toBeInTheDocument();
    expect(addMembership).toHaveBeenCalledOnce();
    await expect.poll(() => document.activeElement).toBe(opener);
  },
);

test.each([
  ["a started record to a later day", "CURRENT", "Start date", "2090-01-01", "its start date cannot be after today"],
  ["an Ended record to no end", "ENDED", "End date (optional)", "", "Its end date stays before today"],
])(
  "moving %s says why, before anything is sent",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0008", "USER-BR-0007"], testcase: ["PEOPLE-TC-0155:gVcxqS5K"] },
  },
  async (_, state, field, value, reason) => {
    const updateMembership = vi.fn(async () => refused(409));

    open(person, {
      grants: grantsOf(),
      organizationPeople: { get: async () => ok(recorded([record("m1", state)])), updateMembership },
    });

    await userEvent.click(memberships().getByRole("button", { name: /^Edit dates: / }));
    const dialog = page.getByRole("dialog", { name: "Change membership dates" });

    await userEvent.fill(dialog.getByLabelText(field), value);

    await expect.element(dialog.getByRole("alert")).toMatchTextContent(reason);
    await expect.element(dialog.getByRole("alert")).not.toMatchTextContent("overlap");
    await expect.element(dialog.getByRole("button", { name: "Save" })).toBeDisabled();
    expect(updateMembership).not.toHaveBeenCalled();
  },
);

test(
  "when the records cannot be read again, each kind still has one card",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0008"], testcase: ["PEOPLE-TC-0156:DTa9MkiR"] },
  },
  async () => {
    const get = vi.fn().mockResolvedValueOnce(ok(recorded())).mockResolvedValue(refused(500));

    open(person, {
      grants: grantsOf(),
      organizationPeople: { get, addMembership: async () => ok({}) },
    });

    await userEvent.click(addMembershipButton());
    await userEvent.click(submitAdd());

    await expect.element(memberships().getByRole("alert")).toBeVisible();
    expect(memberships().elements()).toHaveLength(1);
    expect(engagements().elements()).toHaveLength(1);
  },
);

test(
  "ending a membership says that access may stay when the access cannot be read",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0008", "USER-AC-0017"] },
  },
  async () => {
    open(person, {
      grants: { get: async () => refused(500), list: async () => ok([ada]) },
      organizationPeople: { get: async () => ok(recorded([record("m1", "CURRENT")])) },
    });

    await userEvent.click(memberships().getByRole("button", { name: /^End: / }));

    await expect
      .element(page.getByRole("dialog", { name: "End membership" }))
      .toMatchTextContent("may have groups or roles here");
  },
);

test(
  "reading the records again keeps the access that is not saved yet",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0008", "WORKSPACE-UI-0007"], testcase: ["PEOPLE-TC-0157:974hUrOp"] },
  },
  async () => {
    const again = Promise.withResolvers<unknown>();
    const get = vi.fn().mockResolvedValueOnce(refused(500)).mockReturnValueOnce(again.promise);

    open(person, { grants: grantsOf(), organizationPeople: { get } });

    await userEvent.click(access().getByRole("button", { name: "Remove Support team" }));
    await userEvent.click(memberships().getByRole("button", { name: "Try again" }));

    await expect.poll(() => get.mock.calls.length).toBe(2);
    await expect.element(access().getByRole("button", { name: "Remove Writer" })).toBeInTheDocument();

    await expect
      .element(access().getByRole("button", { name: "Remove Support team", exact: false }))
      .not.toBeInTheDocument();

    again.resolve(ok(recorded()));
    await expect.element(memberships()).toMatchTextContent("No membership is recorded.");

    await expect
      .element(access().getByRole("button", { name: "Remove Support team", exact: false }))
      .not.toBeInTheDocument();
  },
);

test(
  "a viewer of the people alone can read the records again after a failure",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0008"], testcase: ["PEOPLE-TC-0158:vO2-biL1"] },
  },
  async () => {
    const get = vi.fn().mockResolvedValueOnce(refused(500)).mockResolvedValue(ok(recorded()));

    open(person, {
      grants: { get: async () => refused(403), list: async () => refused(403) },
      organizationPeople: { get },
    });

    await expect.element(page.getByRole("alert")).toBeVisible();
    await expect.element(page.getByRole("alert")).not.toMatchTextContent("not available");
    await userEvent.click(page.getByRole("button", { name: "Try again" }));

    await expect.element(memberships()).toMatchTextContent("No membership is recorded.");
  },
);

test(
  "a record that starts while the dialog is open says why it cannot move",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0008", "USER-BR-0007"], testcase: ["PEOPLE-TC-0155:gVcxqS5K"] },
  },
  async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2030-01-01T12:00:00Z"));
    const updateMembership = vi.fn(async () => refused(409));

    open(person, {
      grants: grantsOf(),
      organizationPeople: {
        get: async () => ok(recorded([record("m1", "UPCOMING", { startDate: "2030-01-02" })])),
        updateMembership,
      },
    });

    await userEvent.click(memberships().getByRole("button", { name: /^Edit dates: / }));
    const dialog = page.getByRole("dialog", { name: "Change membership dates" });
    await userEvent.fill(dialog.getByLabelText("Start date"), "2030-01-05");
    vi.setSystemTime(new Date("2030-01-03T12:00:00Z"));
    await userEvent.click(dialog.getByRole("button", { name: "Save" }));

    await expect.element(dialog.getByRole("alert")).toMatchTextContent("its start date cannot be after today");
    expect(updateMembership).not.toHaveBeenCalled();
  },
);

test(
  "adding an engagement takes the chosen type and asks for a missing start date",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0008"] },
  },
  async () => {
    const addEngagement = vi.fn(async () => ok({}));

    open(person, { grants: grantsOf(), organizationPeople: { get: async () => ok(recorded()), addEngagement } });

    await userEvent.click(engagements().getByRole("button", { name: "Add engagement" }));
    const dialog = page.getByRole("dialog", { name: "Add engagement" });
    const add = dialog.getByRole("button", { name: "Add" });

    await userEvent.fill(dialog.getByLabelText("Start date"), "");
    await expect.element(dialog.getByRole("alert")).toHaveTextContent("Enter the start date.");
    await expect.element(add).toBeDisabled();

    await userEvent.fill(dialog.getByLabelText("Start date"), "2030-01-05");
    await userEvent.click(dialog.getByRole("combobox", { name: "Type" }));
    await userEvent.click(page.getByRole("option", { name: "Partner" }));
    await userEvent.click(add);

    await expect.poll(() => addEngagement.mock.calls.length).toBe(1);

    expect(addEngagement).toHaveBeenCalledWith({
      userId: "ada",
      accessScope,
      type: "PARTNER",
      startDate: "2030-01-05",
    });
  },
);

test(
  "on a narrow screen a person's row shows what the table shows, and tapping the name opens the person",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Touch],
    meta: { requirement: ["USER-UI-0008"], testcase: ["MEMBERSHIPS-TC-0001:PEmw8nCY"] },
  },
  async () => {
    await page.viewport(390, 844);
    const opened = vi.fn();

    const stay = (event: Event) => {
      const link = (event.target as Element).closest("a");

      if (link) {
        event.preventDefault();
        opened(link.getAttribute("href"));
      }
    };

    document.addEventListener("click", stay, { capture: true });

    try {
      open(<OrganizationPeople mayFindPeople />, { organizationPeople: { list: async () => ok([ada]) } });

      const row = page.getByRole("listitem").filter({ hasText: "Ada Lovelace" });
      await expect.element(row).toBeVisible();

      for (const shown of ["ada.l", "Member", "Employee", "Support team", "Writer"]) {
        await expect.element(row.getByText(shown, { exact: true })).toBeVisible();
      }

      await userEvent.click(row.getByRole("link", { name: "Ada Lovelace" }));

      expect(opened).toHaveBeenCalledExactlyOnceWith("/org/acme/members/ada");
    } finally {
      document.removeEventListener("click", stay, { capture: true });
      await page.viewport(1024, 768);
    }
  },
);
