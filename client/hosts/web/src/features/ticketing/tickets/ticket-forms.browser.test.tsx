import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, onTestFinished, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { CreateTicket } from "./CreateTicket.tsx";
import { TicketDetail } from "./TicketDetail.tsx";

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

beforeEach(() => {
  push.mockReset();
  read.mockReset().mockResolvedValue(ticketWith({}));
  create.mockReset().mockResolvedValue(ok({ id }));
  update.mockReset().mockResolvedValue(ok({}));
});

afterEach(cleanup);

/** Both clicks arrive before the page renders again, like a double click on a busy page. */
function clickTwice(name: string) {
  const target = button(name).element() as HTMLElement;
  target.click();
  target.click();
}

function show(screen: ReactNode) {
  const sdk = {
    tickets: {
      get: read,
      history: answer([]),
      create,
      update,
    },
    ticketDiscussions: { list: answer([]) },
    ticketTypes: { list: answer([incident, request]) },
  };

  return render(
    <IntlTestProvider>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <SDKProvider sdk={sdk as never}>
          <DialogScope>{screen}</DialogScope>
        </SDKProvider>
      </QueryClientProvider>
    </IntlTestProvider>,
  );
}

const button = (name: string) => page.getByRole("button", { name, exact: true });
const input = (name: string) => page.getByLabelText(name, { exact: true });

async function choose(name: string, option: string) {
  await userEvent.click(input(name));
  const choice = page.getByRole("option", { name: option, exact: true });
  await userEvent.click(choice);
  await expect.element(choice).not.toBeInTheDocument();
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

const local = (text: string) => new Date(text).toISOString();

test(
  "an edit sends each changed value with its type and clears the emptied ones",
  { meta: { requirement: ["TICKET-UI-0002", "TICKET-FIELD-FR-0009"] } },
  async () => {
    await edit();
    await userEvent.fill(input("Title"), "VPN is slow");
    await describeAs("Since **Tuesday**");
    await userEvent.fill(input("team"), "");
    await userEvent.fill(input("effort"), "0.50");
    await userEvent.fill(input("day"), "2026-12-31");
    await userEvent.fill(input("due"), "2027-01-02T10:15");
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
          due: local("2027-01-02T10:15"),
          urgent: true,
          // oxlint-disable-next-line unicorn/no-null -- null clears the stored value
          severity: null,
          areas: ["web"],
        },
      },
    });
  },
);

test("saving an unchanged Ticket closes the editor without a request", async () => {
  // A one-line input shows no line break, which must not count as a change.
  read.mockResolvedValue(ticketWith({ customFields: { ...stored, team: "Network\nand mail" } }));
  await edit();
  await userEvent.fill(input("effort"), "4");
  await userEvent.fill(input("effort"), "3");
  await userEvent.click(button("Save changes"));

  await expect.element(button("Edit ticket")).toBeVisible();
  expect(update).not.toHaveBeenCalled();
});

test(
  "a saved Ticket can be edited again once its saved values are read back",
  { meta: { requirement: ["TICKET-UI-0004"] } },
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
  { meta: { requirement: ["TICKET-UI-0004"] } },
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
  { meta: { requirement: ["TICKET-UI-0004"] } },
  async () => {
    await edit();
    await userEvent.fill(input("team"), "Support");
    read.mockRejectedValueOnce(new Error("no answer"));
    await userEvent.click(button("Save changes"));
    await expect.element(page.getByRole("alert")).toHaveTextContent("Unable to load ticket");
    await expect.element(button("Edit ticket")).not.toBeInTheDocument();

    read.mockResolvedValue(ticketWith({ customFields: { ...stored, team: "Support" } }));
    await userEvent.click(button("Try again"));
    await userEvent.click(button("Edit ticket"));
    await expect.element(input("team")).toHaveValue("Support");
  },
);

test(
  "a refused edit keeps every value and can be sent again unchanged",
  { meta: { requirement: ["TICKET-UI-0002"] } },
  async () => {
    update.mockResolvedValueOnce({ ok: false, status: 403 });
    await edit();
    await userEvent.fill(input("team"), "Support");
    await userEvent.click(button("Save changes"));

    await expect.element(page.getByRole("alert")).toHaveTextContent("Unable to update ticket");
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
  "a new Ticket sends the entered values once and leaves out the empty ones",
  { meta: { requirement: ["TICKET-UI-0002"] } },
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
    expect(push).not.toHaveBeenCalled();

    resolve(ok({ id }));
    await expect.poll(() => push.mock.calls).toEqual([["/work/tickets"]]);

    expect(create).toHaveBeenCalledExactlyOnceWith({
      ticketTypeId: "incident",
      expectedTemplateVersionId: "incident-v1",
      title: "Printer jam",
      status: "Open",
      customFields: { description: "Tray **two**", effort: 0, urgent: false, areas: ["vpn", "web"] },
    });
  },
);

test("another Ticket type starts with empty fields and keeps the title and status", async () => {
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
});

test(
  "a value that the browser accepts but the Template does not is explained before it is sent",
  { meta: { requirement: ["TICKET-FIELD-BR-0002", "TICKET-UI-0002"] } },
  async () => {
    show(<CreateTicket />);
    await choose("Ticket type", "Incident");
    await userEvent.fill(input("Title"), "Printer jam");
    await userEvent.fill(input("Status"), "Open");
    await describeAs("No");
    await userEvent.click(button("Create ticket"));

    await expect.element(page.getByRole("alert")).toHaveTextContent("description must contain at least 3 characters.");

    expect(create).not.toHaveBeenCalled();
    await describeAs("Not printing");
    await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
    await userEvent.click(button("Create ticket"));
    await expect.poll(() => push.mock.calls.length).toBe(1);
  },
);

test("a new reason replaces the refusal of the previous submission", async () => {
  create.mockResolvedValueOnce({ ok: false, status: 409 });
  show(<CreateTicket />);
  await choose("Ticket type", "Incident");
  await userEvent.fill(input("Title"), "Printer jam");
  await userEvent.fill(input("Status"), "Open");
  await userEvent.click(button("Create ticket"));
  await expect.element(page.getByRole("alert")).toBeVisible();

  await userEvent.fill(input("Title"), "   ");
  await userEvent.click(button("Create ticket"));
  await expect.element(page.getByRole("alert")).toHaveTextContent("Title is required.");
  await userEvent.fill(input("Title"), "Printer jam again");
  await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
});

test("a refused creation keeps the values and can be sent again", async () => {
  create.mockResolvedValueOnce({ ok: false, status: 409 });
  show(<CreateTicket />);
  await choose("Ticket type", "Request");
  await userEvent.fill(input("Title"), "Printer jam");
  await userEvent.fill(input("Status"), "Open");
  await userEvent.click(button("Create ticket"));

  await expect.element(page.getByRole("alert")).toHaveTextContent("Unable to create ticket");
  await expect.element(input("Title")).toHaveValue("Printer jam");
  await userEvent.click(button("Create ticket"));
  await expect.poll(() => push.mock.calls).toEqual([["/work/tickets"]]);
  expect(create).toHaveBeenCalledTimes(2);
});

test(
  "a number with too many digits is explained and kept, for a new Ticket and for an edit",
  { meta: { requirement: ["TICKET-FIELD-BR-0002", "TICKET-UI-0002"], issue: ["taskmigo/taskmigo#680"] } },
  async () => {
    await edit();
    await userEvent.fill(input("effort"), "12345678901234567890");
    await userEvent.click(button("Save changes"));

    await expect.element(page.getByRole("alert")).toHaveTextContent("effort has too many digits to be saved exactly.");
    expect((input("effort").element() as HTMLInputElement).value).toBe("12345678901234567890");
    expect(update).not.toHaveBeenCalled();

    cleanup();
    show(<CreateTicket />);
    await userEvent.fill(input("Title"), "Printer jam");
    await choose("Ticket type", "Request");
    await userEvent.fill(input("Status"), "Open");
    await userEvent.fill(input("effort"), "0.12345678901234567890");
    await userEvent.click(button("Create ticket"));

    await expect.element(page.getByRole("alert")).toHaveTextContent("effort has too many digits to be saved exactly.");
    expect(create).not.toHaveBeenCalled();
    await userEvent.fill(input("effort"), "0.125");
    await userEvent.click(button("Create ticket"));
    await expect.poll(() => create.mock.calls.length).toBe(1);
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ customFields: { effort: 0.125 } }));
  },
);
