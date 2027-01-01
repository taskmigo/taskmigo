import type { TemplateVersion } from "@taskmigo/protocol";
import { SDKProvider } from "@taskmigo/sdk-react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { cleanup, render } from "@testing-library/react";
import { useState, type ReactNode } from "react";
import { page, userEvent } from "vitest/browser";
import { afterEach, describe, expect, test, vi } from "vitest";
import { AllowedUi } from "#/test/AllowedUi.tsx";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { UserAuditLog } from "#/features/audit/UserAuditLog.tsx";
import { AclLogDetail } from "#/features/authorization/log/AclLogDetail.tsx";
import { AclLogList } from "#/features/authorization/log/AclLogList.tsx";
import { refused, requestId } from "#/features/authorization/log/acl-log-fixtures.ts";
import { PeopleList } from "#/features/identity/PeopleList.tsx";
import { PersonDetail } from "#/features/identity/PersonDetail.tsx";
import { TemplateChangeSummary } from "#/features/ticketing/ticket-types/TemplateChangeSummary.tsx";
import { draftFromSnapshot } from "#/features/ticketing/ticket-types/ticket-template-management-model.ts";
import { TicketTemplateHistory } from "#/features/ticketing/ticket-types/TicketTemplateHistory.tsx";
import { TicketTemplateSnapshot } from "#/features/ticketing/ticket-types/TicketTemplateSnapshot.tsx";
import { initialDiscussions } from "#/features/ticketing/discussions/discussion-state.ts";
import { TicketDiscussions } from "#/features/ticketing/discussions/TicketDiscussions.tsx";
import { TicketDetail } from "#/features/ticketing/tickets/TicketDetail.tsx";
import { TicketHistory } from "#/features/ticketing/tickets/TicketHistory.tsx";
import { Tickets } from "#/features/ticketing/tickets/Tickets.tsx";
import { Browsers, Features } from "../../../../../../test/tags";

// next/link reads build-time variables that only the Next.js compiler replaces.
vi.hoisted(() => Object.assign(globalThis, { process: { env: {} } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

vi.mock("#/internal/runtime/session/session-recovery.ts", () => ({
  useSessionRecovery: () => () => false,
  recoverExpiredSession: () => false,
}));

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const field = (key: string, dataType: "DATE" | "DATETIME", constraints = {}) => ({
  fieldId: key,
  key,
  labels: { en: key },
  dataType,
  required: false,
  constraints,
});

const limited = (fieldId: string, minimum: string) =>
  draftFromSnapshot({ ...field(fieldId, "DATETIME", { minimum }), labels: { en: fieldId } });

const rules = { name: "Asia/Ho_Chi_Minh", initialOffset: 25_200, changes: [] };
const evening = "2026-12-20T18:00:00Z";
const nextMorning = "Dec 21, 2026, 01:00 (UTC+07:00)";

const event = {
  id: "event",
  occurredAt: evening,
  operation: "UPDATE",
  actor: { username: "ada" },
  changes: [
    { field: "customFields.starts", sensitive: false, before: undefined, after: "2026-12-20T20:30:00Z" },
    { field: "customFields.due", sensitive: false, before: "2026-12-20", after: "2026-12-21" },
  ],
};

const ticket = {
  id: "0198b1c2-0000-7000-8000-000000000001",
  title: "VPN is down",
  status: "Open",
  ticketTypeId: "incident",
  updatedAt: evening,
  customFields: { starts: evening, ends: "2026-12-20T18:00:07Z", due: "2026-12-20" },
};

const ticketFields = [field("starts", "DATETIME"), field("ends", "DATETIME"), field("due", "DATE")];

const person = { id: "ada", username: "ada", displayName: "Ada Lovelace", status: "RETAINED", retainedAt: evening };

const author = { id: "ada", displayName: "Ada Lovelace" };

const discussion = {
  id: "discussion",
  title: "Root cause",
  description: "The certificate expired",
  author,
  createdAt: evening,
  lastActivityAt: "2026-12-20T19:15:00Z",
  commentCount: 1,
};

const found = (data: unknown) => async () => ({ ok: true, value: { success: true, data, meta: {} } });

const listed = (data: unknown[]) => async () => ({
  ok: true,
  value: {
    success: true,
    data,
    meta: { pagination: { offset: { page: 1, pageSize: 20, totalItems: data.length, totalPages: 1 } } },
  },
});

const sdk = {
  accountSettings: { get: found({ timeZone: rules.name, timeZoneRules: rules }) },
  tickets: {
    list: listed([ticket]),
    get: found({ ticket, template: { id: "v1", version: 1, status: "ACTIVE", fields: ticketFields } }),
    history: found([event]),
  },
  ticketTypes: {
    listTemplates: listed([{ id: "v1", version: 1, status: "SUPERSEDED", activatedAt: evening }]),
    list: found([{ id: "incident", key: "incident", name: "Incident", status: "ACTIVE" }]),
  },
  ticketDiscussions: {
    list: listed([discussion]),
    get: found(discussion),
    listComments: listed([
      {
        id: "comment",
        author,
        body: "Confirmed",
        createdAt: "2026-12-20T19:15:00Z",
        version: 0,
        permissions: { edit: false, delete: false, restore: false },
      },
    ]),
  },
  aclLogs: {
    list: listed([{ ...refused.entry, occurredAt: evening }]),
    get: found({ ...refused, entry: { ...refused.entry, occurredAt: evening } }),
    statements: listed([]),
  },
  users: {
    list: listed([person]),
    get: found(person),
    effectiveStatements: async () => ({ ok: false, status: 403 }),
    passwordPermission: async () => ({ ok: false, status: 403 }),
  },
  language: { schema: async () => ({ ok: false, status: 503 }) },
  audit: { listUserLogs: listed([{ id: "log", occurredAt: evening, entityId: "ada", operation: "UPDATE" }]) },
};

function open(content: ReactNode) {
  render(
    <IntlTestProvider>
      <AllowedUi>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <SDKProvider sdk={sdk as never}>
            <DialogScope>{content}</DialogScope>
          </SDKProvider>
        </QueryClientProvider>
      </AllowedUi>
    </IntlTestProvider>,
  );
}

/** Expects a row as narrow screens show it. */
async function expectCard(text: string, time: string) {
  const { innerWidth, innerHeight } = globalThis;
  await page.viewport(390, 844);

  try {
    await expect.element(page.getByRole("listitem").filter({ hasText: text })).toMatchTextContent(time);
  } finally {
    await page.viewport(innerWidth, innerHeight);
  }
}

function Discussions() {
  const [state, setState] = useState(initialDiscussions);

  return <TicketDiscussions ticketId={ticket.id} state={state} onChange={setState} />;
}

describe(
  "times of every screen",
  {
    tags: [
      Features.Access,
      Features.Audit,
      Features.General,
      Features.People,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
    ],
    meta: { requirement: ["GENERAL-FR-0004", "GENERAL-AC-0006"] },
  },
  () => {
    test(
      "the Ticket list shows the date of the last update in the account's time zone, in rows",
      { tags: [Browsers.Fine], meta: { testcase: ["TICKET-SCREENS-TC-0007:gpzYMtG-"] } },
      async () => {
        open(<Tickets userId="u1" />);

        await expect.element(page.getByRole("row", { name: /VPN is down/ })).toMatchTextContent("Dec 21, 2026");
      },
    );

    test(
      "the Ticket list shows the date of the last update in the account's time zone, in cards",
      { tags: [Browsers.Touch], meta: { testcase: ["TICKET-SCREENS-TC-0008:zIDuR-z_"] } },
      async () => {
        open(<Tickets userId="u1" />);

        await expectCard("VPN is down", "Dec 21, 2026");
      },
    );

    test(
      "a Ticket shows its DATETIME values, with seconds only when there are some, and leaves a DATE alone",
      { tags: [Browsers.Fine], meta: { testcase: ["TICKET-SCREENS-TC-0032:YZ85hTn3"] } },
      async () => {
        open(<TicketDetail id={ticket.id} />);

        const properties = page.getByLabelText("Ticket properties");
        await expect.element(properties.getByText(nextMorning)).toBeVisible();
        await expect.element(properties.getByText("Dec 21, 2026, 01:00:07 (UTC+07:00)")).toBeVisible();
        await expect.element(properties.getByText("2026-12-20")).toBeVisible();
      },
    );

    test(
      "Ticket discussions show when each was started, last active and commented on",
      { tags: [Browsers.Fine], meta: { testcase: ["TICKET-SCREENS-TC-0108:cG54sCNi"] } },
      async () => {
        open(<Discussions />);
        const row = page.getByRole("button", { name: /Root cause/ });
        await expect.element(row).toMatchTextContent("Last activity Dec 21, 2026, 02:15 (UTC+07:00)");
        await userEvent.click(row);

        await expect
          .element(page.getByText(/started this discussion/))
          .toHaveTextContent("Ada Lovelace started this discussion on " + nextMorning);

        await expect
          .element(page.getByRole("article").filter({ hasText: "Confirmed" }))
          .toMatchTextContent("Dec 21, 2026, 02:15 (UTC+07:00)");
      },
    );

    test(
      "the ACL log shows the second of each request, in rows and on its page",
      { tags: [Browsers.Fine], meta: { testcase: ["ACCESS-TC-0077:r3MKrIuI"] } },
      async () => {
        open(<AclLogList userId="u1" />);

        await expect
          .element(page.getByRole("row", { name: /linh/i }))
          .toMatchTextContent("Dec 21, 2026, 01:00:00 (UTC+07:00)");

        cleanup();

        open(<AclLogDetail id={requestId} />);
        await expect.element(page.getByText("Dec 21, 2026, 01:00:00 (UTC+07:00)")).toBeVisible();
      },
    );

    test(
      "the ACL log shows the second of each request, in cards",
      { tags: [Browsers.Touch], meta: { testcase: ["ACCESS-TC-0078:IpX2bi4e"] } },
      async () => {
        open(<AclLogList userId="u1" />);

        await expectCard("Linh", "Dec 21, 2026, 01:00:00 (UTC+07:00)");
      },
    );

    test(
      "People shows when a person was retained, in the list and on their page",
      { tags: [Browsers.Fine], meta: { testcase: ["PEOPLE-TC-0057:-2ZQr6yd"] } },
      async () => {
        localStorage.setItem("taskmigo:people-columns:v1:u1", JSON.stringify(["Retained at"]));
        open(<PeopleList userId="u1" />);
        await expect.element(page.getByRole("row", { name: /Ada Lovelace/ })).toMatchTextContent(nextMorning);
        cleanup();

        open(<PersonDetail id="ada" userId="grace" />);
        await expect.element(page.getByText(nextMorning)).toBeVisible();
      },
    );

    test(
      "the User audit history shows when each change happened",
      { tags: [Browsers.Fine], meta: { testcase: ["AUDIT-TC-0018:IzNBn2im"] } },
      async () => {
        open(<UserAuditLog />);

        await expect.element(page.getByRole("row", { name: /UPDATE/ })).toMatchTextContent(nextMorning);
      },
    );
  },
);

describe(
  "times of a Ticket",
  {
    tags: [
      Features.Access,
      Features.Audit,
      Features.General,
      Features.People,
      Features.TicketFields,
      Features.TicketTypes,
      Features.Tickets,
      Browsers.Fine,
    ],
    meta: { requirement: ["GENERAL-FR-0004"] },
  },
  () => {
    test(
      "history shows each time in the account's time zone and leaves a date alone",
      { meta: { testcase: ["TICKET-SCREENS-TC-0082:JRYapkty"] } },
      async () => {
        open(<TicketHistory ticketId="ticket" fields={[field("starts", "DATETIME"), field("due", "DATE")]} />);

        const entry = page.getByRole("button", { name: /ada/ });
        await expect.element(entry).toMatchTextContent("Dec 21, 2026, 01:00 (UTC+07:00) · Changes: 2");
        await userEvent.click(entry);

        await expect.element(page.getByRole("listitem")).toMatchTextContent("Dec 21, 2026, 03:30 (UTC+07:00)");
        await expect.element(page.getByText("2026-12-20")).toBeVisible();
        await expect.element(page.getByText("2026-12-21")).toBeVisible();
      },
    );

    test(
      "the list of Template versions shows the date of each activation",
      { meta: { testcase: ["TICKET-SCREENS-TC-0132:y9fyrna4"] } },
      async () => {
        open(<TicketTemplateHistory ticketTypeId="incident" />);

        await expect.element(page.getByRole("button", { name: /version 1/i })).toMatchTextContent("Dec 21, 2026");
      },
    );

    test(
      "a Template version shows its times and its DATETIME limits, and keeps DATE limits",
      { meta: { testcase: ["TICKET-SCREENS-TC-0131:ZM3zd0nY"] } },
      async () => {
        const template = {
          id: "template",
          version: 1,
          status: "SUPERSEDED",
          activatedAt: "2026-12-20T18:00:00Z",
          supersededAt: "2026-12-21T18:00:00Z",
          fields: [
            field("starts", "DATETIME", { minimum: "2026-12-31T17:00:00Z" }),
            field("due", "DATE", { maximum: "2026-12-31" }),
          ],
        } as unknown as TemplateVersion;

        open(<TicketTemplateSnapshot template={template} />);

        await expect.element(page.getByText("Activated Dec 21, 2026, 01:00 (UTC+07:00)")).toBeVisible();
        await expect.element(page.getByText("Superseded Dec 22, 2026, 01:00 (UTC+07:00)")).toBeVisible();
        await expect.element(page.getByText(/Jan 1, 2027, 00:00 \(UTC\+07:00\)/)).toBeVisible();
        await expect.element(page.getByText(/2026-12-31/)).toBeVisible();
      },
    );

    test(
      "the review of a Template shows the DATETIME limits before and after, and an incomplete one as typed",
      { meta: { testcase: ["TICKET-SCREENS-TC-0133:3JFNuRpm", "TICKET-SCREENS-TC-0134:emKfJzeA"] } },
      async () => {
        open(
          <TemplateChangeSummary
            base={[limited("starts", evening)]}
            fields={[
              limited("starts", "2026-12-20T18:00:07Z"),
              limited("ends", "2026-12-31T17:00:00Z"),
              limited("typing", "2026-12-2"),
            ]}
          />,
        );

        await expect.element(page.getByText(nextMorning)).toBeVisible();
        await expect.element(page.getByText("Dec 21, 2026, 01:00:07 (UTC+07:00)")).toBeVisible();
        await expect.element(page.getByText("Jan 1, 2027, 00:00 (UTC+07:00)")).toBeVisible();
        await expect.element(page.getByText("2026-12-2")).toBeVisible();
      },
    );
  },
);
