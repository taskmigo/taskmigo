import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SDKProvider } from "@taskmigo/sdk-react";
import type { AccountSettings } from "@taskmigo/protocol";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, onTestFinished, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { TimeZoneNotice } from "#/features/account/time-zone/TimeZoneNotice.tsx";
import { TimeZoneSetting } from "#/features/account/TimeZoneSetting.tsx";
import { AllowedUi } from "#/test/AllowedUi.tsx";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { settingsIn, testZones, type TestZone } from "#/test/time-zones.ts";
import { CreateTicket } from "./CreateTicket.tsx";
import { TicketDetail } from "./TicketDetail.tsx";
import { Browsers, Features } from "../../../../../../test/tags";

const push = vi.hoisted(() => {
  // next/link reads build-time variables that only the Next.js compiler replaces.
  Object.assign(globalThis, { process: { env: {} } });

  return vi.fn();
});

vi.mock("#/internal/runtime/session/session-recovery.ts", () => ({ useSessionRecovery: () => () => false }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const id = "0198b1c2-0000-7000-8000-000000000001";
const pagination = { offset: { page: 1, pageSize: 20, totalItems: 0, totalPages: 0 } };
const ok = (data: unknown) => ({ ok: true, value: { success: true, data, meta: { pagination } } });
const answer = (data: unknown) => async () => ok(data);

const field = (key: string, dataType: string, constraints = {}, required = false) => ({
  fieldId: key,
  key,
  dataType,
  labels: { en: key },
  required,
  constraints,
});

const options = (...keys: string[]) => ({ options: keys.map((key) => ({ key, labels: { en: key.toUpperCase() } })) });

const fields = [
  field("description", "STRING", { minLength: 3 }),
  field("team", "STRING"),
  field("effort", "NUMBER"),
  field("day", "DATE"),
  field("due", "DATETIME"),
  field("urgent", "BOOLEAN"),
  field("severity", "ENUM", options("low", "high")),
  field("areas", "ENUM", { multiple: true, ...options("vpn", "mail", "web") }),
];

const type = (key: string, name: string, typeFields: unknown[]) => ({
  id: key,
  key,
  name,
  status: "ACTIVE",
  currentTemplate: { id: `${key}-v1`, version: 1, status: "ACTIVE", fields: typeFields },
});

const incident = type("incident", "Incident", fields);
const request = type("request", "Request", [field("team", "STRING"), field("effort", "NUMBER")]);

const stored = {
  description: "Since *Monday*",
  team: "Network",
  effort: 3,
  day: "2026-12-24",
  due: "2026-12-24T09:30:15.123456Z",
  urgent: false,
  severity: "low",
  areas: ["vpn", "web"],
};

const ticket = { id, title: "VPN is down", status: "Open", ticketTypeId: "incident", customFields: stored };
const ticketWith = (changes: object) => ok({ ticket: { ...ticket, ...changes }, template: incident.currentTemplate });
const read = vi.fn<() => Promise<unknown>>();
const create = vi.fn<(input: unknown) => Promise<unknown>>();
const update = vi.fn<(input: { patch: unknown }) => Promise<unknown>>();
const account = vi.fn<() => Promise<unknown>>();

beforeEach(() => {
  read.mockReset().mockResolvedValue(ticketWith({}));
  create.mockReset().mockResolvedValue(ok({ id }));
  update.mockReset().mockResolvedValue(ok({}));
  account.mockReset().mockResolvedValue(ok(settingsIn("UTC")));
});

afterEach(cleanup);

/** Both clicks arrive before the page renders again, like a double click on a busy page. */
function clickTwice(name: string) {
  const target = button(name).element() as HTMLElement;
  target.click();
  target.click();
}

function show(screen: ReactNode, types: unknown[] = [incident, request]) {
  const sdk = {
    tickets: {
      get: read,
      history: answer([]),
      create,
      update,
    },
    ticketDiscussions: { list: answer([]) },
    ticketTypes: { list: answer(types) },
    accountSettings: {
      get: account,
      timeZones: answer(testZones),
      change: async ({ timeZone }: { timeZone: TestZone }) => ok(settingsIn(timeZone)),
    },
  };

  return render(
    <IntlTestProvider>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <SDKProvider sdk={sdk as never}>
          <DialogScope>
            <AllowedUi>{screen}</AllowedUi>
          </DialogScope>
        </SDKProvider>
      </QueryClientProvider>
    </IntlTestProvider>,
  );
}

const button = (name: string, options?: { exact: boolean }) => page.getByRole("button", { name, ...options });
const input = (name: string, options?: { exact: boolean }) => page.getByLabelText(name, options);

async function choose(name: string, option: string) {
  await userEvent.click(input(name));
  const choice = page.getByRole("option", { name: option });
  await expect.element(choice).toBeVisible();
  await userEvent.click(choice);
  await expect.element(choice).not.toBeInTheDocument();
  await expect.element(input(name)).toMatchTextContent(option);
}

async function describeAs(text: string) {
  await userEvent.click(button("Markdown"));
  await userEvent.fill(page.getByRole("textbox", { name: "description" }), text);
}

async function edit() {
  show(<TicketDetail id={id} />);
  await userEvent.click(button("Edit ticket"));
  await expect.element(input("Title")).toHaveValue("VPN is down");
}

test(
  "an edit sends each changed value with its type and clears the emptied ones",
  {
    tags: [Features.General, Features.TicketFields, Features.TicketTypes, Features.Tickets, Browsers.Fine],
    timeout: 30_000,
    meta: {
      requirement: ["TICKET-UI-0002", "TICKET-FIELD-FR-0009"],
      testcase: [
        "TICKET-SCREENS-TC-0036:KHkeTYGs",
        "TICKET-SCREENS-TC-0039:OfXME2P_",
        "TICKET-SCREENS-TC-0047:-Wk1B3JG",
      ],
    },
  },
  async () => {
    await edit();
    await userEvent.fill(input("Title"), "VPN is slow");
    await describeAs("Since **Tuesday**");
    await userEvent.fill(input("team"), "");
    await userEvent.fill(input("effort"), "0.50");
    await userEvent.fill(input("day"), "2026-12-31");
    await enterDue("2027-01-02", "10:15");
    await choose("urgent", "Yes");
    await choose("severity", "Choose a value");
    await userEvent.click(button("Remove VPN"));
    clickTwice("Save changes");

    await expect.element(button("Edit ticket")).toBeVisible();

    expect(update).toHaveBeenCalledExactlyOnceWith({
      id,
      patch: {
        title: "VPN is slow",
        customFields: {
          description: "Since **Tuesday**",
          // oxlint-disable-next-line unicorn/no-null -- null clears the stored value
          team: null,
          effort: 0.5,
          day: "2026-12-31",
          due: "2027-01-02T10:15:00.000Z",
          urgent: true,
          // oxlint-disable-next-line unicorn/no-null -- null clears the stored value
          severity: null,
          areas: ["web"],
        },
      },
    });
  },
);

test(
  "saving an unchanged Ticket closes the editor without a request",
  {
    tags: [Features.General, Features.TicketFields, Features.TicketTypes, Features.Tickets, Browsers.Fine],
    meta: {
      testcase: [
        "TICKET-SCREENS-TC-0037:5WF64Alg",
        "TICKET-SCREENS-TC-0044:zjF2jnXv",
        "TICKET-SCREENS-TC-0055:KELO-NEw",
      ],
    },
  },
  async () => {
    // A one-line input shows no line break, which must not count as a change.
    read.mockResolvedValue(ticketWith({ customFields: { ...stored, team: "Network\nand mail" } }));
    await edit();
    await userEvent.fill(input("effort"), "4");
    await userEvent.fill(input("effort"), "3");
    await userEvent.click(button("Save changes"));

    await expect.element(button("Edit ticket")).toBeVisible();
    expect(update).not.toHaveBeenCalled();
  },
);

test(
  "a saved Ticket can be edited again once its saved values are read back",
  {
    tags: [Features.General, Features.TicketFields, Features.TicketTypes, Features.Tickets, Browsers.Fine],
    meta: {
      requirement: ["TICKET-UI-0004"],
      testcase: ["TICKET-SCREENS-TC-0040:CYnTwBZU", "TICKET-SCREENS-TC-0041:cqx52r0U"],
    },
  },
  async () => {
    const reading = Promise.withResolvers<unknown>();
    await edit();
    await userEvent.fill(input("team"), "Network and support");
    read.mockReturnValueOnce(reading.promise);
    await userEvent.click(button("Save changes"));
    await expect.element(button("Edit ticket")).toBeDisabled();

    reading.resolve(ticketWith({ customFields: { ...stored, team: "Network and support" } }));
    await userEvent.click(button("Edit ticket"));
    await expect.element(input("team")).toHaveValue("Network and support");
    await userEvent.fill(input("Status"), "Closed");
    await userEvent.click(button("Save changes"));
    await expect.element(button("Edit ticket")).toBeVisible();
    expect(update).toHaveBeenLastCalledWith({ id, patch: { status: "Closed" } });
  },
);

test(
  "a Ticket saved while the connection drops can be edited again once it is read back online",
  {
    tags: [Features.General, Features.TicketFields, Features.TicketTypes, Features.Tickets, Browsers.Fine],
    meta: { requirement: ["TICKET-UI-0004"], testcase: ["TICKET-SCREENS-TC-0042:MSCCsU0p"] },
  },
  async () => {
    const saving = Promise.withResolvers<unknown>();
    onTestFinished(() => onlineManager.setOnline(true));
    await edit();
    await userEvent.fill(input("team"), "Support");
    update.mockReturnValueOnce(saving.promise);
    await userEvent.click(button("Save changes"));

    onlineManager.setOnline(false);
    read.mockResolvedValue(ticketWith({ customFields: { ...stored, team: "Support" } }));
    saving.resolve(ok({}));
    await expect.element(button("Edit ticket")).toBeDisabled();

    onlineManager.setOnline(true);
    await userEvent.click(button("Edit ticket"));
    await expect.element(input("team")).toHaveValue("Support");
  },
);

test(
  "a saved Ticket that cannot be read back offers a retry and no form with the old values",
  {
    tags: [Features.General, Features.TicketFields, Features.TicketTypes, Features.Tickets, Browsers.Fine],
    meta: { requirement: ["TICKET-UI-0004"], testcase: ["TICKET-SCREENS-TC-0043:yJUinUfq"] },
  },
  async () => {
    await edit();
    await userEvent.fill(input("team"), "Support");
    read.mockRejectedValueOnce(new Error("no answer"));
    await userEvent.click(button("Save changes"));
    await expect.element(page.getByRole("alert")).toMatchTextContent("Unable to load ticket");
    await expect.element(button("Edit ticket", { exact: false })).not.toBeInTheDocument();

    read.mockResolvedValue(ticketWith({ customFields: { ...stored, team: "Support" } }));
    await userEvent.click(button("Try again"));
    await userEvent.click(button("Edit ticket"));
    await expect.element(input("team")).toHaveValue("Support");
  },
);

test(
  "a refused edit keeps every value and can be sent again unchanged",
  {
    tags: [Features.General, Features.TicketFields, Features.TicketTypes, Features.Tickets, Browsers.Fine],
    meta: { requirement: ["TICKET-UI-0002"], testcase: ["TICKET-SCREENS-TC-0038:hjonhauO"] },
  },
  async () => {
    update.mockResolvedValueOnce({ ok: false, status: 403 });
    await edit();
    await userEvent.fill(input("team"), "Support");
    await userEvent.click(button("Save changes"));

    await expect.element(page.getByRole("alert")).toMatchTextContent("Unable to update ticket");
    await expect.element(input("team")).toHaveValue("Support");
    await userEvent.click(button("Save changes"));
    await expect.element(button("Edit ticket")).toBeVisible();

    expect(update.mock.calls.map(([{ patch }]) => patch)).toEqual([
      { customFields: { team: "Support" } },
      { customFields: { team: "Support" } },
    ]);
  },
);

test(
  "Cancel returns to the stored Ticket, before anything is sent and after a refusal that kept the input",
  {
    tags: [Features.General, Features.TicketFields, Features.TicketTypes, Features.Tickets, Browsers.Fine],
    meta: { requirement: ["TICKET-AC-0004"], testcase: ["TICKET-SCREENS-TC-0033:H7XhnUNl"] },
  },
  async () => {
    update.mockResolvedValueOnce({ ok: false, status: 403 });
    await edit();
    await userEvent.fill(input("Title"), "Cancelled change");
    await userEvent.click(button("Cancel"));
    await expect.element(page.getByRole("heading", { name: "VPN is down" })).toBeVisible();
    expect(update).not.toHaveBeenCalled();

    await userEvent.click(button("Edit ticket"));
    await expect.element(input("Title")).toHaveValue("VPN is down");
    await userEvent.fill(input("Title"), "Denied change");
    await userEvent.fill(input("Status"), "Closed");
    await userEvent.click(button("Save changes"));

    await expect.element(page.getByRole("alert")).toMatchTextContent("Unable to update ticket");
    await expect.element(input("Title")).toHaveValue("Denied change");
    await expect.element(input("Status")).toHaveValue("Closed");
    await expect.element(button("Save changes")).toBeEnabled();
    await userEvent.click(button("Cancel"));

    await expect.element(page.getByRole("heading", { name: "VPN is down" })).toBeVisible();
    await expect.element(page.getByText("Open")).toBeVisible();
    await expect.element(input("Title", { exact: false })).not.toBeInTheDocument();
    expect(update).toHaveBeenCalledOnce();
  },
);

test(
  "a new Ticket sends the entered values once and leaves out the empty ones",
  {
    tags: [Features.General, Features.TicketFields, Features.TicketTypes, Features.Tickets, Browsers.Fine],
    meta: {
      requirement: ["TICKET-UI-0002"],
      testcase: ["TICKET-SCREENS-TC-0013:8cMOkxlK", "TICKET-SCREENS-TC-0017:kg0bXLVN"],
    },
  },
  async () => {
    const { promise, resolve } = Promise.withResolvers<unknown>();
    create.mockReturnValueOnce(promise);
    show(<CreateTicket />);
    await userEvent.fill(input("Title"), "Printer jam");
    await expect.element(button("Create ticket")).toBeDisabled();
    await choose("Ticket type", "Incident");
    await userEvent.fill(input("Status"), "Open");
    await describeAs("Tray **two**");
    await userEvent.fill(input("effort"), "0");
    await choose("urgent", "No");
    await userEvent.click(input("areas"));
    await userEvent.click(page.getByRole("option", { name: "WEB" }));
    await userEvent.click(page.getByRole("option", { name: "VPN" }));
    await userEvent.keyboard("{Escape}");

    clickTwice("Create ticket");
    await expect.element(button("Creating…")).toBeDisabled();
    await expect.element(input("Title")).toBeDisabled();
    await expect.element(input("Title")).toHaveValue("Printer jam");
    await expect.element(input("Status")).toBeDisabled();
    expect(push).not.toHaveBeenCalled();

    resolve(ok({ id }));
    await expect.poll(() => push.mock.calls).toEqual([["/org/default/tickets"]]);

    expect(create).toHaveBeenCalledExactlyOnceWith({
      ticketTypeId: "incident",
      expectedTemplateVersionId: "incident-v1",
      title: "Printer jam",
      status: "Open",
      customFields: { description: "Tray **two**", effort: 0, urgent: false, areas: ["vpn", "web"] },
    });
  },
);

test(
  "another Ticket type starts with empty fields and keeps the title and status",
  {
    tags: [Features.General, Features.TicketFields, Features.TicketTypes, Features.Tickets, Browsers.Fine],
    meta: { testcase: ["TICKET-SCREENS-TC-0015:9kb43wA_", "TICKET-SCREENS-TC-0016:Lqr-1C0g"] },
  },
  async () => {
    show(<CreateTicket />);
    await choose("Ticket type", "Incident");
    await userEvent.fill(input("Title"), "Printer jam");
    await userEvent.fill(input("Status"), "Open");
    await userEvent.fill(input("team"), "Network");
    await describeAs("Tray two");
    // Choosing the same type again is not a change.
    await choose("Ticket type", "Incident");
    await expect.element(input("team")).toHaveValue("Network");
    await expect.element(page.getByRole("textbox", { name: "description" })).toHaveValue("Tray two");
    await choose("Ticket type", "Request");

    await expect.element(input("team")).toHaveValue("");
    await userEvent.fill(input("effort"), "2");
    await userEvent.click(button("Create ticket"));
    await expect.poll(() => create.mock.calls.length).toBe(1);

    expect(create).toHaveBeenCalledWith({
      ticketTypeId: "request",
      expectedTemplateVersionId: "request-v1",
      title: "Printer jam",
      status: "Open",
      customFields: { effort: 2 },
    });
  },
);

test(
  "a value that the browser accepts but the Template does not is explained before it is sent",
  {
    tags: [Features.General, Features.TicketFields, Features.TicketTypes, Features.Tickets, Browsers.Fine],
    meta: { requirement: ["TICKET-FIELD-BR-0002", "TICKET-UI-0002"], testcase: ["TICKET-SCREENS-TC-0018:k7myFv83"] },
  },
  async () => {
    show(<CreateTicket />);
    await choose("Ticket type", "Incident");
    await userEvent.fill(input("Title"), "Printer jam");
    await userEvent.fill(input("Status"), "Open");
    await describeAs("No");
    await userEvent.click(button("Create ticket"));

    await expect.element(page.getByRole("alert")).toMatchTextContent("description must contain at least 3 characters.");

    expect(create).not.toHaveBeenCalled();
    await describeAs("Not printing");
    await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
    await userEvent.click(button("Create ticket"));
    await expect.poll(() => push.mock.calls.length).toBe(1);
  },
);

test(
  "a new reason replaces the refusal of the previous submission",
  { tags: [Features.General, Features.TicketFields, Features.TicketTypes, Features.Tickets, Browsers.Fine] },
  async () => {
    create.mockResolvedValueOnce({ ok: false, status: 409 });
    show(<CreateTicket />);
    await choose("Ticket type", "Incident");
    await userEvent.fill(input("Title"), "Printer jam");
    await userEvent.fill(input("Status"), "Open");
    await userEvent.click(button("Create ticket"));
    await expect.element(page.getByRole("alert")).toBeVisible();

    await userEvent.fill(input("Title"), "   ");
    await userEvent.click(button("Create ticket"));
    await expect.element(page.getByRole("alert")).toMatchTextContent("Title is required.");
    await userEvent.fill(input("Title"), "Printer jam again");
    await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
  },
);

test.each([
  { failure: "the server refuses it", fail: async () => ({ ok: false, status: 409 }) },
  { failure: "the server is unavailable", fail: async () => ({ ok: false, status: 503 }) },
  { failure: "the connection is lost", fail: () => Promise.reject(new Error("Failed to fetch")) },
])(
  "a new Ticket keeps its values when $failure, and a retry creates it once",
  {
    tags: [Features.General, Features.TicketFields, Features.TicketTypes, Features.Tickets, Browsers.Fine],
    meta: { requirement: ["TICKET-AC-0001", "TICKET-UI-0002"], testcase: ["TICKET-SCREENS-TC-0011:az2b377L"] },
  },
  async ({ fail }) => {
    create.mockImplementationOnce(fail);
    show(<CreateTicket />);
    await choose("Ticket type", "Request");
    await userEvent.fill(input("Title"), "Printer jam");
    await userEvent.fill(input("Status"), "Open");
    await userEvent.click(button("Create ticket"));

    await expect.element(page.getByRole("alert")).toMatchTextContent("Unable to create ticket");
    await expect.element(input("Title")).toHaveValue("Printer jam");
    await expect.element(input("Status")).toHaveValue("Open");
    expect(create).toHaveBeenCalledOnce();
    expect(push).not.toHaveBeenCalled();

    await userEvent.click(button("Create ticket"));
    await expect.poll(() => push.mock.calls).toEqual([["/org/default/tickets"]]);
    const entered = expect.objectContaining({ ticketTypeId: "request", title: "Printer jam", status: "Open" });
    expect(create.mock.calls).toEqual([[entered], [entered]]);
  },
);

const due = page.getByRole("group", { name: "due" });

const deployment = type("deployment", "Deployment", [
  field("due", "DATETIME", { minimum: "2026-01-01T00:00:00Z", maximum: "2026-12-31T00:00:00Z" }),
]);

const cutover = type("cutover", "Cutover", [field("due", "DATETIME", { minimum: "2026-11-01T06:00:00Z" })]);

async function enterDue(date: string, time: string) {
  const dateInput = input("due, date");
  const timeInput = input("due, time");
  await expect.element(dateInput).toBeVisible();
  await expect.element(timeInput).toBeVisible();
  await userEvent.fill(dateInput, date);
  await userEvent.fill(timeInput, time);
}

async function createIn(settings: Pick<AccountSettings, "timeZone" | "timeZoneRules">, typeName: string) {
  account.mockResolvedValue(ok(settings));
  show(<CreateTicket />, [incident, deployment, cutover]);
  await userEvent.fill(input("Title"), "Release");
  await choose("Ticket type", typeName);
  await userEvent.fill(input("Status"), "Open");
}

async function editIn(zone: TestZone, dueAt: string) {
  account.mockResolvedValue(ok(settingsIn(zone)));
  read.mockResolvedValue(ticketWith({ customFields: { ...stored, due: dueAt } }));

  show(
    <>
      <TimeZoneSetting />
      <TicketDetail id={id} />
    </>,
  );

  await userEvent.click(button("Edit ticket"));
}

async function moveAccountTo(name: string) {
  await userEvent.click(page.getByRole("combobox", { name: "Time zone" }));
  await userEvent.click(page.getByRole("option", { name }));
  await expect.element(page.getByText("Time zone saved.")).toBeVisible();
}

const patches = () => update.mock.calls.map(([{ patch }]) => patch);

describe(
  "a date and time",
  {
    tags: [Features.General, Features.TicketFields, Features.TicketTypes, Features.Tickets, Browsers.Fine],
    meta: { requirement: ["GENERAL-FR-0005", "TICKET-UI-0002", "TICKET-UI-0004"] },
  },
  () => {
    test(
      "of a new Ticket is in the time zone of the account; a date has none",
      { meta: { testcase: ["TICKET-SCREENS-TC-0046:tj2MSD8T", "TICKET-SCREENS-TC-0049:qRmo5hke"] } },
      async () => {
        await createIn(settingsIn("America/New_York"), "Incident");
        await userEvent.fill(input("day"), "2026-07-01");
        await enterDue("2026-07-01", "21:30");
        await expect.element(due).toMatchTextContent("America/New_York (UTC-04:00)");
        await expect.element(page.getByText(/America\/New_York/)).toHaveLength(1);
        await userEvent.click(button("Create ticket"));

        await expect.poll(() => push.mock.calls.length).toBe(1);

        expect(create.mock.calls[0]?.[0]).toMatchObject({
          customFields: { day: "2026-07-01", due: "2026-07-02T01:30:00.000Z" },
        });
      },
    );

    test.each(["America/New_York", "Asia/Nowhere"])(
      "follows the rules of the server in %s, not the browser's",
      { meta: { testcase: ["GENERAL-TC-0053:qBbhtE3Y", "TICKET-SCREENS-TC-0046:tj2MSD8T"] } },
      async (name) => {
        await createIn({ timeZone: name, timeZoneRules: { name, initialOffset: 7.5 * 3600, changes: [] } }, "Incident");
        await enterDue("2026-07-01", "21:30");
        await expect.element(due).toMatchTextContent(`${name} (UTC+07:30)`);
        await userEvent.click(button("Create ticket"));

        await expect.poll(() => push.mock.calls.length).toBe(1);
        expect(create.mock.calls[0]?.[0]).toMatchObject({ customFields: { due: "2026-07-01T14:00:00.000Z" } });
      },
    );

    test(
      "is not sent while it does not exist or can mean two moments",
      {
        timeout: 30_000,
        meta: {
          requirement: ["GENERAL-AC-0010", "GENERAL-AC-0011"],
          testcase: [
            "TICKET-SCREENS-TC-0050:K9SRF3f1",
            "TICKET-SCREENS-TC-0051:Th3TMwGB",
            "TICKET-SCREENS-TC-0068:JRK7xQf6",
          ],
        },
      },
      async () => {
        await createIn(settingsIn("America/New_York"), "Incident");
        await enterDue("2026-03-08", "02:30");

        await expect
          .element(page.getByText("due is not a complete date and time.", { exact: false }))
          .not.toBeInTheDocument();

        await userEvent.click(button("Create ticket"));
        await expect.element(page.getByText("due is not a complete date and time.")).toBeVisible();
        expect(create).not.toHaveBeenCalled();
        cleanup();

        for (const [index, [offset, moment]] of (
          [
            ["UTC-04:00", "2026-11-01T05:30:00.000Z"],
            ["UTC-05:00", "2026-11-01T06:30:00.000Z"],
          ] as const
        ).entries()) {
          if (index > 0) {
            cleanup();
            push.mockReset();
            create.mockClear();
          }
          await createIn(settingsIn("America/New_York"), "Incident");
          await enterDue("2026-11-01", "01:30");
          await userEvent.click(button("Create ticket"));
          await expect.element(page.getByText("due is not a complete date and time.")).toBeVisible();
          expect(create).not.toHaveBeenCalled();

          await userEvent.click(button(offset));
          if (index === 1) {
            create.mockResolvedValueOnce({ ok: false, status: 503 });
          }
          await userEvent.click(button("Create ticket"));
          if (index === 1) {
            await expect.element(page.getByText("Unable to create ticket")).toBeVisible();
            await expect.element(button(offset)).toHaveAttribute("aria-pressed", "true");
            await userEvent.click(button("Create ticket"));
          }
          await expect.poll(() => push.mock.calls.length).toBe(1);
          expect(create.mock.calls.at(-1)?.[0]).toMatchObject({ customFields: { due: moment } });
          expect(create).toHaveBeenCalledTimes(index === 1 ? 2 : 1);
        }
      },
    );

    test(
      "outside its limits is refused, and the limits read in the time zone of the account",
      { meta: { testcase: ["TICKET-SCREENS-TC-0064:QV7kKqxY", "TICKET-SCREENS-TC-0065:TUAHUz1y"] } },
      async () => {
        await createIn(settingsIn("Asia/Tokyo"), "Deployment");

        await expect
          .element(due)
          .toMatchTextContent("From Jan 1, 2026, 09:00 (UTC+09:00) to Dec 31, 2026, 09:00 (UTC+09:00)");

        await enterDue("2026-12-31", "09:01");
        await userEvent.click(button("Create ticket"));
        await expect.element(page.getByText("due is outside its limits.")).toBeVisible();
        await userEvent.fill(input("due, time"), "09:00");
        await userEvent.click(button("Create ticket"));

        await expect.poll(() => push.mock.calls.length).toBe(1);
        expect(create.mock.calls[0]?.[0]).toMatchObject({ customFields: { due: "2026-12-31T00:00:00.000Z" } });
      },
    );

    test(
      "after the last moment that the server can read is not sent",
      { meta: { testcase: ["TICKET-SCREENS-TC-0076:7ekGwhvE"] } },
      async () => {
        await createIn(settingsIn("America/New_York"), "Incident");
        await enterDue("9999-12-31", "19:00");
        await expect.element(page.getByText("This is after the last accepted time.")).toBeVisible();
        await userEvent.click(button("Create ticket"));
        await expect.element(page.getByText("due is outside its limits.")).toBeVisible();
        expect(create).not.toHaveBeenCalled();
        await userEvent.fill(input("due, time"), "18:59");
        await userEvent.click(button("Create ticket"));

        await expect.poll(() => push.mock.calls.length).toBe(1);
        expect(create.mock.calls[0]?.[0]).toMatchObject({ customFields: { due: "9999-12-31T23:59:00.000Z" } });
      },
    );

    test(
      "that occurs twice is within its limits only with the offset that is",
      { meta: { testcase: ["TICKET-SCREENS-TC-0066:Kw1OIe5x"] } },
      async () => {
        await createIn(settingsIn("America/New_York"), "Cutover");
        await enterDue("2026-11-01", "01:30");
        await userEvent.click(button("UTC-04:00"));
        await userEvent.click(button("Create ticket"));
        await expect.element(page.getByText("due is outside its limits.")).toBeVisible();
        expect(create).not.toHaveBeenCalled();
        await userEvent.click(button("UTC-05:00"));
        await userEvent.click(button("Create ticket"));

        await expect.poll(() => push.mock.calls.length).toBe(1);
        expect(create.mock.calls[0]?.[0]).toMatchObject({ customFields: { due: "2026-11-01T06:30:00.000Z" } });
      },
    );

    test.each([
      ["Asia/Kathmandu", "2026-12-24T09:30:15.123456Z", "(UTC+05:45)", "15:15:15.123"],
      ["America/New_York", "2026-11-01T06:30:00Z", "(UTC-05:00)", "01:30"],
    ] as const)(
      "in %s that is entered again as it was is not sent",
      { meta: { testcase: ["TICKET-SCREENS-TC-0055:KELO-NEw"] } },
      async (zone, dueAt, offset, time) => {
        await editIn(zone, dueAt);
        await expect.element(due).toMatchTextContent(`${zone} ${offset}`);
        await expect.element(input("due, time")).toHaveValue(time);
        await userEvent.fill(input("due, time"), "05:00");
        await userEvent.fill(input("due, time"), time);
        if (zone === "America/New_York") {
          await userEvent.click(button("UTC-05:00"));
        }
        await userEvent.click(button("Save changes"));

        await expect.element(button("Edit ticket")).toBeVisible();
        expect(update).not.toHaveBeenCalled();
      },
    );

    test(
      "that occurs twice can move to its other offset",
      { meta: { testcase: ["TICKET-SCREENS-TC-0054:YlGyyQQT"] } },
      async () => {
        await editIn("America/New_York", "2026-11-01T06:30:00Z");
        await expect.element(button("UTC-05:00")).toHaveAttribute("aria-pressed", "true");
        await userEvent.click(button("UTC-04:00"));
        await userEvent.click(button("Save changes"));

        await expect.element(button("Edit ticket")).toBeVisible();
        expect(patches()).toEqual([{ customFields: { due: "2026-11-01T05:30:00.000Z" } }]);
      },
    );

    test(
      "without its time is refused, and an emptied one is removed",
      { meta: { testcase: ["TICKET-SCREENS-TC-0067:2DYFMBnN"] } },
      async () => {
        await editIn("Asia/Ho_Chi_Minh", "2026-12-24T09:30:00Z");
        await userEvent.fill(input("due, time"), "");
        await userEvent.click(button("Save changes"));
        await expect.element(page.getByText("Enter both a date and a time.")).toBeVisible();
        expect(update).not.toHaveBeenCalled();
        await userEvent.fill(input("due, date"), "");
        await userEvent.click(button("Save changes"));

        await expect.element(button("Edit ticket")).toBeVisible();
        // oxlint-disable-next-line unicorn/no-null -- null clears the stored value
        expect(patches()).toEqual([{ customFields: { due: null } }]);
      },
    );

    test(
      "keeps the time zone of its form, and shows in the new one after the save",
      {
        meta: {
          requirement: ["GENERAL-AC-0012"],
          testcase: ["TICKET-SCREENS-TC-0058:tT6e9vN2", "TICKET-SCREENS-TC-0059:ngEqSDf-"],
        },
      },
      async () => {
        await editIn("Asia/Ho_Chi_Minh", "2026-12-24T09:30:00Z");
        await userEvent.fill(input("due, time"), "10:00");
        await moveAccountTo("Asia/Tokyo (UTC+09:00)");
        await expect.element(due).toMatchTextContent("Asia/Ho_Chi_Minh (UTC+07:00)");
        await expect.element(input("due, time")).toHaveValue("10:00");
        read.mockResolvedValue(ticketWith({ customFields: { ...stored, due: "2026-12-24T03:00:00Z" } }));
        await userEvent.click(button("Save changes"));

        await expect.element(page.getByText("Dec 24, 2026, 12:00")).toBeVisible();
        expect(patches()).toEqual([{ customFields: { due: "2026-12-24T03:00:00.000Z" } }]);
        await userEvent.click(button("Edit ticket"));
        await expect.element(due).toMatchTextContent("Asia/Tokyo (UTC+09:00)");
        await expect.element(input("due, time")).toHaveValue("12:00");
      },
    );

    test(
      "of a new Ticket keeps the time zone that applied when the first one appeared",
      { meta: { testcase: ["TICKET-SCREENS-TC-0058:tT6e9vN2"] } },
      async () => {
        show(
          <>
            <TimeZoneSetting />
            <CreateTicket />
          </>,
          [incident, deployment],
        );

        await userEvent.fill(input("Title"), "Release");
        await moveAccountTo("Asia/Ho_Chi_Minh (UTC+07:00)");
        await choose("Ticket type", "Incident");
        await expect.element(due).toMatchTextContent("Asia/Ho_Chi_Minh (UTC+07:00)");
        await moveAccountTo("Asia/Tokyo (UTC+09:00)");
        await choose("Ticket type", "Deployment");
        await expect.element(due).toMatchTextContent("Asia/Ho_Chi_Minh (UTC+07:00)");
      },
    );

    test(
      "stays as it is while the time zone cannot be read, and other values are saved",
      { meta: { testcase: ["TICKET-SCREENS-TC-0061:koChOqU8"] } },
      async () => {
        account.mockResolvedValue({ ok: false, status: 503 });
        show(<TicketDetail id={id} />);
        await userEvent.click(button("Edit ticket"));
        await expect.element(due).toMatchTextContent("Dec 24, 2026, 09:30:15 (UTC+00:00)");
        await expect.element(due).toMatchTextContent("This cannot be changed until your time zone is loaded.");
        await expect.element(input("due, date", { exact: false })).not.toBeInTheDocument();
        await userEvent.fill(input("Title"), "VPN is slow");
        await userEvent.fill(input("day"), "2026-12-31");
        await userEvent.click(button("Save changes"));

        await expect.element(button("Edit ticket")).toBeVisible();
        expect(patches()).toEqual([{ title: "VPN is slow", customFields: { day: "2026-12-31" } }]);
      },
    );

    test(
      "can be entered once the time zone is there, and other values stay",
      { meta: { testcase: ["TICKET-SCREENS-TC-0060:pbQ265zN", "TICKET-SCREENS-TC-0062:BcB6xEcI"] } },
      async () => {
        const first = Promise.withResolvers<unknown>();
        account.mockReturnValueOnce(first.promise).mockResolvedValue(ok(settingsIn("Asia/Ho_Chi_Minh")));

        show(
          <>
            <TimeZoneNotice />
            <CreateTicket />
          </>,
        );

        await choose("Ticket type", "Incident");
        await expect.element(due).toMatchTextContent("Loading your time zone…");
        await expect.element(input("due, date", { exact: false })).not.toBeInTheDocument();
        await userEvent.fill(input("Title"), "Release");
        await userEvent.fill(input("day"), "2026-12-31");
        first.resolve({ ok: false, status: 503 });
        await expect.element(due).toMatchTextContent("This cannot be changed until your time zone is loaded.");
        await userEvent.fill(input("Status"), "Open");
        await userEvent.click(button("Try again"));
        await enterDue("2026-12-31", "09:00");
        await expect.element(due).toMatchTextContent("Asia/Ho_Chi_Minh (UTC+07:00)");
        await userEvent.click(button("Create ticket"));

        await expect.poll(() => push.mock.calls.length).toBe(1);

        expect(create.mock.calls[0]?.[0]).toMatchObject({
          title: "Release",
          status: "Open",
          customFields: { day: "2026-12-31", due: "2026-12-31T02:00:00.000Z" },
        });
      },
    );

    test(
      "that is optional does not stop a new Ticket while the time zone cannot be read",
      { meta: { testcase: ["TICKET-SCREENS-TC-0063:QNi_53oD"] } },
      async () => {
        account.mockResolvedValue({ ok: false, status: 503 });
        show(<CreateTicket />);
        await userEvent.fill(input("Title"), "Release");
        await choose("Ticket type", "Incident");
        await userEvent.fill(input("Status"), "Open");
        await expect.element(due).toMatchTextContent("This cannot be changed until your time zone is loaded.");
        await userEvent.click(button("Create ticket"));

        await expect.poll(() => push.mock.calls.length).toBe(1);
        expect(create.mock.calls[0]?.[0]).toMatchObject({ title: "Release", customFields: {} });
      },
    );

    test(
      "that is required stops a new Ticket while the time zone cannot be read",
      { meta: { testcase: ["TICKET-SCREENS-TC-0063:QNi_53oD"] } },
      async () => {
        account.mockResolvedValue({ ok: false, status: 503 });
        show(<CreateTicket />, [type("release", "Release", [field("due", "DATETIME", {}, true)])]);
        await userEvent.fill(input("Title"), "Release");
        await choose("Ticket type", "Release");
        await userEvent.fill(input("Status"), "Open");
        await userEvent.click(button("Create ticket"));

        await expect.element(page.getByText("due is required.")).toBeVisible();
        expect(create).not.toHaveBeenCalled();
      },
    );
  },
);
