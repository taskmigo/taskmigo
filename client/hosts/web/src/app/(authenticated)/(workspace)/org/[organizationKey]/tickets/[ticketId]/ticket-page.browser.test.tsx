import { cleanup, render } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { AllowedUi } from "#/test/AllowedUi.tsx";
import { BreadcrumbSlot } from "#/app/_layouts/workspace/PageTitle.tsx";
import { FeatureTestProvider } from "#/test/FeatureTestProvider.tsx";
import { TicketPageContent } from "./TicketPageContent.tsx";
import { Browsers, Features } from "../../../../../../../../../../test/tags";

// next/link reads build-time variables that only the Next.js compiler replaces.
vi.hoisted(() => Object.assign(globalThis, { process: { env: {} } }));
vi.mock("#/internal/runtime/session/session-recovery.ts", () => ({ useSessionRecovery: () => () => false }));

afterEach(cleanup);

const id = "0198b1c2-0000-7000-8000-000000000001";
const template = { id: "v1", version: 1, status: "ACTIVE", fields: [] };
const ticket = { id, title: "VPN is down", status: "Open", ticketTypeId: "incident", customFields: {} };
const success = (data: unknown) => ({ ok: true, value: { success: true, data, meta: {} } });

const breadcrumb = page.getByRole("navigation", { name: "breadcrumb" });
const skeleton = () => breadcrumb.element().querySelector('[data-slot="skeleton"]');

function Page({ get }: { get: () => Promise<unknown> }) {
  const [slot, setSlot] = useState<HTMLOListElement | null>();

  const sdk = {
    tickets: { get, history: async () => success([]) },
    ticketDiscussions: { list: async () => success([]) },
    ticketTypes: { list: async () => success([]) },
  };

  return (
    <FeatureTestProvider sdk={sdk}>
      <AllowedUi>
        <nav aria-label="breadcrumb">
          <ol ref={setSlot} />
        </nav>
        <BreadcrumbSlot value={slot ?? undefined}>
          <TicketPageContent id={id} />
        </BreadcrumbSlot>
      </AllowedUi>
    </FeatureTestProvider>
  );
}

const loading = { meta: { requirement: ["TICKET-UI-0003"], testcase: ["TICKET-SCREENS-TC-0025:uQu6PTrn"] } };

test(
  "the breadcrumb shows a skeleton until the Ticket title is loaded",
  { ...loading, tags: [Features.Tickets, Browsers.Fine] },
  async () => {
    const response = Promise.withResolvers<unknown>();
    render(<Page get={() => response.promise} />);

    await expect.element(page.getByRole("status")).toMatchTextContent("Loading ticket");
    expect(skeleton()).not.toBeNull();
    await expect.element(breadcrumb).not.toMatchTextContent(ticket.title);

    response.resolve(success({ ticket, template }));

    await expect.element(breadcrumb).toMatchTextContent(ticket.title);
    expect(skeleton()).toBeNull();
  },
);

const failing = { meta: { requirement: ["TICKET-UI-0003"], testcase: ["TICKET-SCREENS-TC-0026:npsFcXq9"] } };

test(
  "a Ticket that failed to load appears after an explicit retry",
  { ...failing, tags: [Features.Tickets, Browsers.Fine] },
  async () => {
    const get = vi.fn().mockResolvedValueOnce({ ok: false, status: 503 });
    get.mockResolvedValue(success({ ticket, template }));
    render(<Page get={get} />);
    const failure = page.getByText(/^Unable to load ticket\b/);
    const heading = page.getByRole("heading", { name: ticket.title });
    const edit = page.getByRole("button", { name: "Edit ticket" });

    await expect.element(failure).toBeVisible();
    expect(get).toHaveBeenCalledOnce();
    await expect.element(heading).not.toBeInTheDocument();
    await expect.element(edit).not.toBeInTheDocument();
    await expect.element(breadcrumb).not.toMatchTextContent(ticket.title);
    expect(skeleton()).toBeNull();

    await userEvent.click(page.getByRole("button", { name: "Try again" }));

    await expect.element(heading).toBeVisible();
    await expect.element(breadcrumb).toMatchTextContent(ticket.title);
    await expect.element(edit).toBeVisible();
    await expect.element(failure).not.toBeInTheDocument();
    await expect.element(page.getByLabelText("Title")).not.toBeInTheDocument();
  },
);

const editing = { meta: { requirement: ["TICKET-UI-0003"], testcase: ["TICKET-SCREENS-TC-0175:uSrpUKD5"] } };

test(
  "the breadcrumb keeps the saved title while another one is entered",
  { ...editing, tags: [Features.Tickets, Browsers.Fine] },
  async () => {
    render(<Page get={async () => success({ ticket, template })} />);
    await userEvent.click(page.getByRole("button", { name: "Edit ticket" }));
    await userEvent.fill(page.getByLabelText("Title"), "Unsaved title");

    await expect.element(breadcrumb).toMatchTextContent(ticket.title);
    await expect.element(breadcrumb).not.toMatchTextContent("Unsaved title");
  },
);
