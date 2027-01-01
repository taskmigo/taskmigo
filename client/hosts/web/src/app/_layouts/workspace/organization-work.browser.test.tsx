import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render } from "@testing-library/react";
import { useEffect, useState, type ReactNode } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { TicketFieldDetails } from "#/features/ticketing/ticket-fields/TicketFieldDetails.tsx";
import { TicketFieldsManagement } from "#/features/ticketing/ticket-fields/TicketFieldsManagement.tsx";
import { TicketTypeDetails } from "#/features/ticketing/ticket-types/TicketTypeDetails.tsx";
import { TicketTypesManagement } from "#/features/ticketing/ticket-types/TicketTypesManagement.tsx";
import { TicketDetail } from "#/features/ticketing/tickets/TicketDetail.tsx";
import { Tickets } from "#/features/ticketing/tickets/Tickets.tsx";
import { HostShutdownContext } from "#/internal/runtime/connection/connection-context.ts";
import { WorkOrganizationContext } from "#/internal/runtime/organization/work-organization.ts";
import { AllowedUi } from "#/test/AllowedUi.tsx";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { OrganizationScope } from "./OrganizationScope.tsx";
import { Browsers, Features } from "../../../../../../test/tags";

vi.hoisted(() => {
  // next/link reads build-time variables that only the Next.js compiler replaces.
  Object.assign(globalThis, { process: { env: {} } });
});

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

vi.mock("#/internal/runtime/session/session-recovery.ts", () => ({
  recoverExpiredSession: () => false,
  useSessionRecovery: () => () => false,
}));

vi.mock("#/features/account/time-zone/Instant.tsx", () => ({
  Instant: ({ at }: { at: string }) => at,
  InstantDate: ({ at }: { at: string }) => at,
}));

const acme = "11111111-1111-4111-8111-111111111111";
const vietnam = "22222222-2222-4222-8222-222222222222";

const ok = (data: unknown, totalItems = 1) => ({
  ok: true as const,
  value: {
    success: true,
    data,
    meta: { pagination: { offset: { page: 1, pageSize: 20, totalItems, totalPages: Math.ceil(totalItems / 20) } } },
  },
});

const severity = {
  id: "severity",
  key: "severity",
  labels: { en: "Severity" },
  dataType: "STRING",
  status: "ACTIVE",
  publishedOptions: [],
  operators: [],
  sortable: true,
  nullable: true,
};

const template = {
  id: "incident-v1",
  version: 1,
  status: "ACTIVE",
  createdAt: "2026-12-26T02:00:00Z",
  fields: [{ fieldId: "severity", key: "severity", dataType: "STRING", labels: { en: "Severity" }, constraints: {} }],
};

const incident = {
  id: "incident",
  key: "incident",
  name: "Incident",
  status: "ACTIVE",
  color: "blue",
  icon: "ticket",
  currentTemplate: template,
};

const ticket = {
  id: "vpn",
  title: "VPN is down",
  status: "Open",
  ticketTypeId: "incident",
  customFields: {},
  updatedAt: "2026-12-26T02:00:00Z",
};

interface Input {
  organizationId?: string;
  page?: number;
  search?: string | undefined;
}

const listTickets = vi.fn(async (_input: Input) => ok([ticket], 45));
const updateTicket = vi.fn<(input: Input) => Promise<object>>();
const updateLabels = vi.fn(async (_input: Input) => ({ ok: true, value: severity }));
const updateType = vi.fn(async (_input: Input) => ok(incident));

const sdk = {
  language: {
    schema: async () => ({ ok: false, status: 404 }),
    analyze: async () => ({ ok: false, status: 404 }),
  },
  tickets: {
    list: listTickets,
    get: async () => ok({ ticket, template }),
    history: async () => ok([]),
    update: updateTicket,
  },
  ticketDiscussions: { list: async () => ok([], 0) },
  ticketFields: { list: async () => ok([severity]), get: async () => ({ ok: true, value: severity }), updateLabels },
  ticketTypes: {
    list: async () => ok([incident]),
    get: async () => ok(incident),
    getTemplate: async () => ok(template),
    listTemplates: async () => ok([template]),
    update: updateType,
  },
  groups: {},
  roles: {},
  statements: {},
  grants: {},
  organizationPeople: {},
  organizationDirectory: {},
  projects: { available: vi.fn(async () => ok([])), availableAt: vi.fn(async () => ok([])) },
  accountSettings: { get: async () => ({ ok: false, status: 404 }) },
};

beforeEach(async () => {
  await page.viewport(1440, 900);
  updateTicket.mockReset();
  localStorage.clear();
});

afterEach(cleanup);

let selectOrganization: (next: { id: string; readOnly: boolean }) => void;

/** Shows a work page as the workspace does, in the Organization that is selected at the moment. */
function Workspace({ children, initial }: { children: ReactNode; initial: { id: string; readOnly: boolean } }) {
  const [selected, setSelected] = useState(initial);

  useEffect(() => {
    selectOrganization = setSelected;
  }, []);

  return (
    <WorkOrganizationContext value={{ ...selected, refresh: () => setSelected({ ...selected, readOnly: true }) }}>
      <OrganizationScope>{children}</OrganizationScope>
    </WorkOrganizationContext>
  );
}

function open(screen: ReactNode, readOnly = false) {
  render(
    <IntlTestProvider>
      <AllowedUi>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <SDKProvider sdk={sdk as never}>
            <HostShutdownContext value={() => {}}>
              <DialogScope>
                <Workspace initial={{ id: acme, readOnly }}>{screen}</Workspace>
              </DialogScope>
            </HostShutdownContext>
          </SDKProvider>
        </QueryClientProvider>
      </AllowedUi>
    </IntlTestProvider>,
  );
}

const button = (name: string) => page.getByRole("button", { name });
const lastList = () => listTickets.mock.lastCall![0];

test(
  "a filter, its counts and the page of the Ticket list do not carry over to another organization",
  {
    tags: [
      Features.Organizations,
      Features.Search,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { requirement: ["WORKSPACE-UI-0010"], testcase: ["WORKSPACE-TC-0152:0Acol7Xy"] },
  },
  async () => {
    open(<Tickets userId="ada" />);
    await userEvent.click(button("Filter"));
    await userEvent.fill(page.getByLabelText("Search by title"), "vpn");
    await userEvent.click(button("Apply filters"));
    await expect.element(button("Filter (1)")).toBeVisible();
    await userEvent.click(page.getByRole("button", { name: /next page/i }));
    await expect.poll(() => lastList().page).toBe(2);
    expect(lastList().search).toBe("vpn");

    act(() => selectOrganization({ id: vietnam, readOnly: false }));

    await expect.poll(() => lastList().organizationId).toBe(vietnam);
    expect(lastList()).toMatchObject({ page: 1 });
    expect(lastList().search).toBeFalsy();
    await expect.element(button("Filter")).toBeVisible();
  },
);

test.each([
  [
    "Ticket field",
    <TicketFieldDetails key="field" id="severity" />,
    async () => {
      await userEvent.click(button("Manage translations"));
      const editor = page.getByRole("dialog", { name: "Translations" });
      await userEvent.fill(editor.getByRole("textbox", { name: "English Severity" }), "Priority");
      await userEvent.click(editor.getByRole("button", { name: "Done" }));
      await userEvent.click(button("Save changes"));
    },
    updateLabels,
  ],
  [
    "Ticket type",
    <TicketTypeDetails key="type" id="incident" />,
    async () => {
      await userEvent.fill(page.getByRole("textbox", { name: "Name" }), "Outage");
      await userEvent.click(button("Save changes").first());
    },
    updateType,
  ],
])(
  "a save on a %s page stays in the organization",
  {
    tags: [
      Features.Organizations,
      Features.Search,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { requirement: ["WORKSPACE-UI-0010"], testcase: ["WORKSPACE-TC-0156:aC4x8xAR"] },
  },
  async (_, screen, save, update) => {
    open(screen);

    await save();

    await expect.poll(() => update.mock.lastCall?.[0].organizationId).toBe(acme);
  },
);

/** Every control that would change work, by the word its name starts with. */
const changing = /^(create|new|add|edit|save|comment|write|archive|retire|activate|delete|restore|reset)\b/i;

const offered = () =>
  [...page.getByRole("button").elements(), ...page.getByRole("link").elements()]
    .map((element) => (element.getAttribute("aria-label") ?? element.textContent).trim())
    .filter((name) => changing.test(name));

test.each([
  ["Tickets", <Tickets key="tickets" userId="ada" />, "VPN is down"],
  ["Ticket", <TicketDetail key="ticket" id="vpn" />, "VPN is down"],
  ["Ticket types", <TicketTypesManagement key="types" />, "Incident"],
  ["Ticket type", <TicketTypeDetails key="type" id="incident" />, "Incident"],
  ["Ticket fields", <TicketFieldsManagement key="fields" />, "Severity"],
  ["Ticket field", <TicketFieldDetails key="field" id="severity" />, "Severity"],
])(
  "the %s page of an archived organization says that it is read-only and offers no change",
  {
    tags: [
      Features.Organizations,
      Features.Search,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { requirement: ["WORKSPACE-UI-0010"], testcase: ["WORKSPACE-TC-0161:G88fkhNN"] },
  },
  async (_, screen, content) => {
    open(screen);
    await expect.element(page.getByText(content).first()).toBeVisible();
    // The same page of an active organization offers changes, so the check below can tell the difference.
    await expect.poll(offered).not.toEqual([]);

    act(() => selectOrganization({ id: acme, readOnly: true }));

    await expect.element(page.getByText("This organization is archived. Its work is read-only.")).toBeVisible();
    await expect.poll(offered).toEqual([]);
  },
);

test(
  "a form that was open when its organization was archived keeps its input and says why",
  {
    tags: [
      Features.Organizations,
      Features.Search,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { requirement: ["WORKSPACE-FR-0004", "WORKSPACE-UI-0010"], testcase: ["WORKSPACE-TC-0162:3BUyPqW9"] },
  },
  async () => {
    updateTicket.mockResolvedValue({ ok: false, status: 409 });
    open(<TicketDetail id="vpn" />);
    await userEvent.click(button("Edit ticket"));
    const title = page.getByLabelText("Title");
    await userEvent.fill(title, "VPN is still down");

    await userEvent.click(button("Save changes"));

    await expect.element(page.getByText("This organization is archived. Its work is read-only.")).toBeVisible();
    await expect.element(page.getByRole("alert").filter({ hasText: "Unable to update" })).toBeVisible();
    await expect.element(title).toHaveValue("VPN is still down");
    await expect.element(button("Save changes")).toBeDisabled();
  },
);
