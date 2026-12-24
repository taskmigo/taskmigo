import { render } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { FeatureTestProvider } from "#/test/FeatureTestProvider.tsx";
import { TicketDetail } from "./TicketDetail.tsx";

vi.mock("#/internal/runtime/session/session-recovery.ts", () => ({ useSessionRecovery: () => () => false }));

const id = "0198b1c2-0000-7000-8000-000000000001";
const ok = (data: unknown) => async () => ({ ok: true, value: { success: true, data, meta: {} } });

const description = {
  fieldId: "description",
  key: "description",
  dataType: "STRING",
  labels: { en: "Description" },
  required: false,
  constraints: {},
};

const template = { id: "v1", version: 1, status: "ACTIVE", fields: [description] };
const type = { id: "incident", key: "incident", name: "Incident", status: "ACTIVE", currentTemplate: template };

function open(update: () => Promise<unknown>) {
  const ticket = {
    id,
    title: "VPN is down",
    status: "Open",
    ticketTypeId: type.id,
    customFields: { description: "Since Monday" },
  };

  const sdk = {
    tickets: { get: ok({ ticket, template }), history: ok([]), update },
    ticketTypes: { list: ok([type]) },
  };

  render(
    <FeatureTestProvider sdk={sdk}>
      <TicketDetail id={id} />
    </FeatureTestProvider>,
  );
}

test(
  "keeps a refused edit in the form and returns to the stored Ticket on Cancel",
  { meta: { requirement: ["TICKET-AC-0004"] } },
  async () => {
    const update = vi.fn(async () => ({ ok: false, status: 403 }));
    open(update);
    await userEvent.click(page.getByRole("button", { name: "Edit ticket" }));
    const title = page.getByLabelText("Title", { exact: true });
    const status = page.getByLabelText("Status", { exact: true });
    const save = page.getByRole("button", { name: "Save changes" });

    await userEvent.fill(title, "Denied change");
    await userEvent.fill(status, "Closed");
    await userEvent.click(save);

    await expect.element(page.getByText("Unable to update ticket", { exact: true })).toBeVisible();
    await expect.element(page.getByText("You do not have access to this resource.")).toBeVisible();
    expect(update.mock.calls).toEqual([[{ id, patch: { title: "Denied change", status: "Closed" } }]]);
    await expect.element(title).toHaveValue("Denied change");
    await expect.element(status).toHaveValue("Closed");
    await expect.element(save).toBeEnabled();

    await userEvent.click(page.getByRole("button", { name: "Cancel", exact: true }));

    await expect.element(page.getByRole("heading", { name: "VPN is down", exact: true })).toBeVisible();
    await expect.element(page.getByText("Open", { exact: true })).toBeVisible();
    await expect.element(title).not.toBeInTheDocument();
  },
);
