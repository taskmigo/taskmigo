import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import {
  UnsavedChangesContext,
  type UnsavedCheck,
} from "#/internal/runtime/unsaved-changes/unsaved-changes-context.ts";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { CreateTicket } from "./CreateTicket.tsx";
import { TicketDetail } from "./TicketDetail.tsx";

// next/link reads build-time variables that only the Next.js compiler replaces.
vi.hoisted(() => Object.assign(globalThis, { process: { env: {} } }));
vi.mock("#/internal/runtime/session/session-recovery.ts", () => ({ useSessionRecovery: () => () => false }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(cleanup);

const id = "0198b1c2-0000-7000-8000-000000000001";
const pagination = { offset: { page: 1, pageSize: 20, totalItems: 0, totalPages: 0 } };
const ok = (data: unknown) => async () => ({ ok: true, value: { success: true, data, meta: { pagination } } });

const field = (key: string, dataType: string, constraints = {}) => ({
  fieldId: key,
  key,
  dataType,
  labels: { en: key },
  required: false,
  constraints,
});

const fields = [
  field("description", "STRING"),
  field("due", "DATETIME"),
  field("urgent", "BOOLEAN"),
  field("areas", "ENUM", { multiple: true, options: [{ key: "vpn", labels: { en: "VPN" } }] }),
];

const template = { id: "v1", version: 1, status: "ACTIVE", fields };
const type = { id: "incident", key: "incident", name: "Incident", status: "ACTIVE", currentTemplate: template };

const ticket = {
  id,
  title: "VPN is down",
  status: "Open",
  ticketTypeId: type.id,
  customFields: { description: "Since *Monday*", due: "2026-12-24T09:30:15.123456Z", urgent: false, areas: ["vpn"] },
};

const created = Promise.withResolvers();
const createDiscussion = vi.fn(() => created.promise);
const instant = "2026-12-25T02:00:00Z";
const discussion = { id: "topic", title: "Root cause", description: "Seen twice", author: { id }, commentCount: 0 };

const button = (name: string) => page.getByRole("button", { name, exact: true });

/** Renders the screen and returns whether leaving it would lose something. */
function open(screen: "create" | "detail") {
  const checks = new Set<UnsavedCheck>();

  const register = (check: UnsavedCheck) => {
    checks.add(check);

    return () => checks.delete(check);
  };

  const sdk = {
    tickets: { get: ok({ ticket, template }), history: ok([]) },
    ticketDiscussions: {
      list: ok([]),
      create: createDiscussion,
      get: ok({ ...discussion, createdAt: instant, lastActivityAt: instant }),
      listComments: ok([]),
    },
    ticketTypes: { list: ok([type]) },
  } as never;

  render(
    <IntlTestProvider>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <SDKProvider sdk={sdk}>
          <UnsavedChangesContext value={{ register, confirmLeave: (leave) => leave(), release: () => checks.clear() }}>
            <DialogScope>{screen === "create" ? <CreateTicket /> : <TicketDetail id={id} />}</DialogScope>
          </UnsavedChangesContext>
        </SDKProvider>
      </QueryClientProvider>
    </IntlTestProvider>,
  );

  return () => [...checks].some((check) => check());
}

const meta = { requirement: ["WORKSPACE-UI-0007"] };

test("a Ticket edit is unsaved while a value differs from the stored one, valid or not", { meta }, async () => {
  const unsaved = open("detail");
  await userEvent.click(page.getByRole("button", { name: "Edit ticket" }));
  const title = page.getByLabelText("Title", { exact: true });

  await expect.element(title).toHaveValue("VPN is down");
  expect(unsaved()).toBe(false);
  await userEvent.fill(title, "VPN is slow");
  expect(unsaved()).toBe(true);
  await userEvent.fill(title, "");
  expect(unsaved()).toBe(true);
  await userEvent.fill(title, "VPN is down");
  expect(unsaved()).toBe(false);

  await userEvent.fill(title, "VPN is slow");
  await userEvent.click(page.getByRole("button", { name: "Cancel" }));
  await expect.element(title).not.toBeInTheDocument();
  expect(unsaved()).toBe(false);
});

test("a new Ticket is unsaved once something is entered", { meta }, async () => {
  const unsaved = open("create");
  const status = page.getByLabelText("Status", { exact: true });

  await expect.element(status).toBeVisible();
  expect(unsaved()).toBe(false);
  await userEvent.fill(status, "Open");
  expect(unsaved()).toBe(true);
});

test(
  "a discussion sent before editing the Ticket is kept, sent once and opened",
  { meta: { requirement: ["TICKET-UI-0006"] } },
  async () => {
    const unsaved = open("detail");
    const title = page.getByLabelText("Title", { exact: true });
    await userEvent.click(button("New discussion"));
    await userEvent.fill(title, "Root cause");
    await userEvent.click(button("Markdown"));
    await userEvent.fill(page.getByRole("textbox", { name: "Description" }), "Seen twice");
    expect(unsaved()).toBe(true);

    await userEvent.click(button("Create discussion"));
    await userEvent.click(button("Edit ticket"));
    await expect.element(title).toHaveValue("VPN is down");
    await userEvent.click(button("Cancel"));

    await expect.element(title).toHaveValue("Root cause");
    await expect.element(button("Creating…")).toBeDisabled();
    expect(createDiscussion).toHaveBeenCalledOnce();
    expect(unsaved()).toBe(true);

    await userEvent.click(button("Edit ticket"));
    created.resolve({ ok: true, value: { success: true, data: { id: "topic" }, meta: {} } });
    await userEvent.click(button("Cancel"));
    await expect.element(page.getByRole("heading", { name: "Root cause" })).toBeVisible();
    expect(unsaved()).toBe(false);
  },
);
