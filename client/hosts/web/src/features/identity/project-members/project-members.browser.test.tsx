import type { ProjectMembership } from "@taskmigo/protocol";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { WorkOrganizationContext } from "#/internal/runtime/organization/work-organization.ts";
import { AllowedUi } from "#/test/AllowedUi.tsx";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { ProjectMemberPage } from "./ProjectMemberPage.tsx";
import { ProjectMembers } from "./ProjectMembers.tsx";
import { ProjectPlaceContext } from "./project-place.ts";
import { Browsers, Features } from "../../../../../../test/tags";

const push = vi.hoisted(() => {
  // next/link reads build-time variables that only the Next.js compiler replaces.
  Object.assign(globalThis, { process: { env: {} } });

  return vi.fn();
});

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("#/internal/runtime/session/session-recovery.ts", () => ({ useSessionRecovery: () => () => false }));

afterEach(cleanup);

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

const record = (change: Partial<ProjectMembership> = {}): ProjectMembership => ({
  id: "record",
  startDate: day(-10),
  state: "CURRENT",
  version: 0,
  ...change,
});

/** Keeps the records like the server, so that a change shows only after they were read again. */
function createServer(memberships: ProjectMembership[] = [record()]) {
  let records = memberships;

  return {
    list: vi.fn(async () => ok([{ ...ada, membership: "CURRENT", represents: [] }])),
    get: vi.fn(async () => ok({ ...ada, memberships: records, representations: [], organizations: [] })),
    lookup: vi.fn(async (_input: { username: string }) => ok(ada)),
    addMembership: vi.fn(async ({ startDate }: { startDate: string }): Promise<object> => {
      records = [...records, record({ id: "added", startDate, state: "UPCOMING" })];

      return ok(records.at(-1));
    }),
    updateMembership: vi.fn(
      async ({
        recordId,
        startDate,
        endDate,
      }: {
        recordId: string;
        startDate: string;
        endDate?: string;
      }): Promise<object> => {
        const state = endDate === day(0) ? "ENDED" : "CURRENT";
        const change = { startDate, state, ...(endDate && { endDate }) } as const;
        records = records.map((item) => (item.id === recordId ? { ...item, ...change } : item));

        return ok(record());
      },
    ),
    removeMembership: vi.fn(async ({ recordId }: { recordId: string }): Promise<object> => {
      records = records.filter(({ id }) => id !== recordId);

      return ok({ id: recordId });
    }),
  };
}

function open(children: ReactNode, server = createServer(), readOnly = false) {
  render(
    <IntlTestProvider>
      <AllowedUi>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <SDKProvider sdk={{ projectMembers: server } as never}>
            <WorkOrganizationContext value={{ key: "acme", projectKey: "website", readOnly }}>
              <ProjectPlaceContext value={{ ...accessScope, readOnly }}>
                <DialogScope>{children}</DialogScope>
              </ProjectPlaceContext>
            </WorkOrganizationContext>
          </SDKProvider>
        </QueryClientProvider>
      </AllowedUi>
    </IntlTestProvider>,
  );

  return server;
}

const member = <ProjectMemberPage id="ada" renderTitle={() => false} />;
const dialog = page.getByRole("dialog").last();
const button = (name: string | RegExp, options?: { exact: boolean }) => page.getByRole("button", { name, ...options });

const meta = { requirement: ["USER-FR-0010"] };

test(
  "ending a membership says that the person may keep access",
  {
    tags: [Features.Organizations, Features.People, Browsers.Fine],
    meta: { ...meta, testcase: ["PEOPLE-TC-0165:0ezJlM9q"] },
  },
  async () => {
    open(member);

    await userEvent.click(button(/^End: /));

    await expect
      .element(dialog)
      .toMatchTextContent("This person may have groups or roles here. Ending the membership does not remove them.");
  },
);

test(
  "a member is found, and memberships are added, changed, ended and removed with the reason of a refusal",
  // A long journey: WebKit 17.4 has passed the default limit on a slow runner.
  {
    tags: [Features.Organizations, Features.People, Browsers.Fine],
    timeout: 30_000,
    meta: { requirement: ["USER-FR-0010", "USER-FR-0011", "USER-FR-0012"], testcase: ["PEOPLE-TC-0166:LIqlfakT"] },
  },
  async () => {
    const finding = open(<ProjectMembers mayFindPeople={false} />);
    await expect.element(page.getByText("Ada Lovelace").first()).toBeVisible();
    await userEvent.click(button("Add person"));
    await userEvent.fill(dialog.getByRole("textbox", { name: "Username" }), "ada.l");
    await userEvent.click(dialog.getByRole("button", { name: "Continue" }));
    await expect.poll(() => push.mock.lastCall?.[0]).toBe("/org/acme/project/website/members/ada");
    expect(finding.lookup.mock.lastCall?.[0]).toMatchObject({ username: "ada.l", accessScope });
    cleanup();

    const server = createServer([record(), record({ id: "later", startDate: day(30), state: "UPCOMING" })]);
    server.addMembership.mockResolvedValueOnce(refused(409));
    server.updateMembership.mockResolvedValueOnce(refused(403));
    server.removeMembership.mockResolvedValueOnce(refused(403)).mockResolvedValueOnce(refused(409));
    open(member, server);
    const count = (name: RegExp) => () => button(name).elements().length;

    await userEvent.click(button("Add membership"));
    await userEvent.fill(dialog.getByLabelText("Start date"), day(40));
    await userEvent.click(dialog.getByRole("button", { name: "Add" }));
    await expect.element(dialog.getByRole("alert")).toMatchTextContent("overlap another record");
    await expect.element(dialog.getByLabelText("Start date")).toHaveValue(day(40));
    expect(server.addMembership.mock.lastCall?.[0]).toMatchObject({ startDate: day(40), accessScope });
    await userEvent.click(dialog.getByRole("button", { name: "Add" }));
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    await expect.poll(count(/^Edit dates: /)).toBe(3);

    await userEvent.click(button(/^Edit dates: .*From/).first());
    await userEvent.fill(dialog.getByLabelText("End date (optional)"), day(60));
    await userEvent.click(dialog.getByRole("button", { name: "Save" }));
    await expect.element(dialog.getByRole("alert")).toMatchTextContent("or the project is archived");
    await expect.element(dialog.getByLabelText("End date (optional)")).toHaveValue(day(60));

    expect(server.updateMembership.mock.lastCall?.[0]).toMatchObject({
      recordId: "record",
      startDate: day(-10),
      endDate: day(60),
      accessScope,
    });

    await userEvent.click(dialog.getByRole("button", { name: "Save" }));
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    await expect.element(page.getByText(/ to /)).toBeVisible();

    server.updateMembership.mockResolvedValueOnce(refused(409));
    await userEvent.click(button(/^End: /));
    await userEvent.click(dialog.getByRole("button", { name: "End" }));
    // The notice about access is an alert too, so the refusal is the first one.
    await expect.element(dialog.getByRole("alert").first()).toMatchTextContent("the project is archived");
    expect(server.updateMembership.mock.lastCall?.[0]).toMatchObject({ recordId: "record", endDate: day(0) });
    await userEvent.click(dialog.getByRole("button", { name: "End" }));
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    await expect.element(button(/^End: /, { exact: false })).not.toBeInTheDocument();

    await userEvent.click(button(/^Remove: /).first());
    const question = page.getByRole("alertdialog");
    // The question stays open after a refusal, so the same button tries again.
    await userEvent.click(question.getByRole("button", { name: "Remove" }));
    await expect.element(question.getByRole("alert")).toMatchTextContent("or the project is archived");
    await userEvent.click(question.getByRole("button", { name: "Remove" }));
    await expect.element(question.getByRole("alert")).toMatchTextContent("has started, or the project is archived");
    await userEvent.click(question.getByRole("button", { name: "Remove" }));
    await expect.element(question).not.toBeInTheDocument();
    await expect.poll(count(/^Edit dates: /)).toBe(2);
    expect(server.removeMembership.mock.lastCall?.[0]).toMatchObject({ recordId: "later", accessScope });

    cleanup();

    open(member, createServer([record(), record({ id: "later", startDate: day(30), state: "UPCOMING" })]), true);
    await expect.element(page.getByRole("heading", { name: "Ada Lovelace" })).toBeVisible();
    await expect.element(button("Add membership", { exact: false })).not.toBeInTheDocument();
    await expect.element(button(/^End: /, { exact: false })).not.toBeInTheDocument();
    await expect.element(button(/^Edit dates: /, { exact: false })).not.toBeInTheDocument();
    await expect.element(button(/^Remove: /, { exact: false })).not.toBeInTheDocument();
    cleanup();

    open(<ProjectMembers mayFindPeople />, createServer(), true);
    await expect.element(page.getByText("Ada Lovelace").first()).toBeVisible();
    await expect.element(button("Add person", { exact: false })).not.toBeInTheDocument();
  },
);

test(
  "the list claims to show memberships only",
  {
    tags: [Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-FR-0011"], testcase: ["PEOPLE-TC-0167:mNMUUTpD"] },
  },
  async () => {
    open(<ProjectMembers mayFindPeople />);

    await expect.element(page.getByText("Everyone with a membership in this project.")).toBeVisible();
  },
);
