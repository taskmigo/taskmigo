import { render } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { FeatureTestProvider } from "#/test/FeatureTestProvider.tsx";
import { CreateTicket } from "./CreateTicket.tsx";

const push = vi.hoisted(() => {
  // next/link reads build-time variables that only the Next.js compiler replaces.
  Object.assign(globalThis, { process: { env: {} } });

  return vi.fn();
});

vi.mock("#/internal/runtime/session/session-recovery.ts", () => ({ useSessionRecovery: () => () => false }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const template = { id: "v1", version: 1, status: "ACTIVE", fields: [] };
const type = { id: "incident", key: "incident", name: "Incident", status: "ACTIVE", currentTemplate: template };

const input = { ticketTypeId: "incident", expectedTemplateVersionId: "v1", title: "VPN is down", status: "Open" };

const title = page.getByLabelText("Title", { exact: true });
const status = page.getByLabelText("Status", { exact: true });
const submit = page.getByRole("button", { name: "Create ticket", exact: true });

/** Opens the form against a fake server and enters a valid Ticket. */
async function enterTicket(create: () => Promise<unknown>) {
  const sdk = {
    tickets: { create },
    ticketTypes: { list: async () => ({ ok: true, value: { success: true, data: [type], meta: {} } }) },
  };

  render(
    <FeatureTestProvider sdk={sdk}>
      <CreateTicket />
    </FeatureTestProvider>,
  );

  await userEvent.click(page.getByLabelText("Ticket type", { exact: true }));
  await userEvent.click(page.getByRole("option", { name: "Incident" }));
  await userEvent.fill(title, input.title);
  await userEvent.fill(status, input.status);
  await expect.element(submit).toBeEnabled();
}

const meta = { requirement: ["TICKET-UI-0002"] };

test.for([
  { failure: "the connection is lost", respond: () => Promise.reject(new Error("Failed to fetch")) },
  { failure: "the server answers with HTTP 503", respond: () => Promise.resolve({ ok: false, status: 503 }) },
])("keeps the entered Ticket and creates it on an explicit retry when $failure", { meta }, async ({ respond }) => {
  const create = vi.fn().mockImplementationOnce(respond).mockResolvedValue({ ok: true, value: {} });
  await enterTicket(create);

  await userEvent.click(submit);

  await expect.element(page.getByText("Unable to create ticket", { exact: true })).toBeVisible();
  await expect.element(submit).toBeEnabled();
  await expect.element(title).toHaveValue(input.title);
  await expect.element(status).toHaveValue(input.status);
  expect(create).toHaveBeenCalledOnce();
  expect(push).not.toHaveBeenCalled();

  await userEvent.click(submit);

  await expect.poll(() => push.mock.calls).toEqual([["/work/tickets"]]);
  expect(create.mock.calls).toEqual([[expect.objectContaining(input)], [expect.objectContaining(input)]]);
});

test("submits a Ticket once while its creation is pending", { meta }, async () => {
  const response = Promise.withResolvers<unknown>();
  const create = vi.fn(() => response.promise);
  await enterTicket(create);

  await userEvent.dblClick(submit);

  await expect.element(page.getByRole("button", { name: "Creating…", exact: true })).toBeDisabled();
  await expect.element(title).toBeDisabled();
  await expect.element(status).toBeDisabled();
  expect(push).not.toHaveBeenCalled();

  response.resolve({ ok: true, value: {} });

  await expect.poll(() => push.mock.calls).toEqual([["/work/tickets"]]);
  expect(create).toHaveBeenCalledOnce();
});
