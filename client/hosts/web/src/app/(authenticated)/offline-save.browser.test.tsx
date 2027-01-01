import { QueryClientProvider } from "@tanstack/react-query";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { cleanup, render } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { TicketTypeSettings } from "#/features/ticketing/ticket-types/TicketTypeSettings.tsx";
import { createAppQueryClient } from "#/internal/runtime/query/query-client.ts";
import { AllowedUi } from "#/test/AllowedUi.tsx";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { Browsers, Features } from "../../../../../test/tags";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(() => {
  cleanup();
  globalThis.dispatchEvent(new Event("online"));
});

const type = {
  id: "t1",
  key: "incident",
  name: "Incident",
  status: "ACTIVE" as const,
  currentTemplate: { id: "v1", fields: [] },
};

/** Leaves the page as the router does: the application around it stays. */
function Page() {
  const [left, setLeft] = useState(false);

  return left ? (
    <p>Another page</p>
  ) : (
    <>
      <button type="button" onClick={() => setLeft(true)}>
        Leave
      </button>
      <TicketTypeSettings initial={type} />
    </>
  );
}

test(
  "a save without a connection fails at once and is not sent later",
  {
    tags: [Features.General, Features.TicketTypes, Browsers.Fine],
    meta: { requirement: ["TICKET-TYPE-UI-0001", "WORKSPACE-UI-0007"], testcase: ["TICKET-SCREENS-TC-0121:6I6ub3ez"] },
  },
  async () => {
    const update = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));

    render(
      <IntlTestProvider>
        <AllowedUi>
          <QueryClientProvider client={createAppQueryClient()}>
            <SDKProvider sdk={{ ticketTypes: { update } } as never}>
              <DialogScope>
                <Page />
              </DialogScope>
            </SDKProvider>
          </QueryClientProvider>
        </AllowedUi>
      </IntlTestProvider>,
    );

    const name = page.getByRole("textbox", { name: "Name" });
    globalThis.dispatchEvent(new Event("offline"));
    await userEvent.fill(name, "Outage");
    await userEvent.click(page.getByRole("button", { name: "Save changes" }));

    await expect.element(page.getByRole("alert")).toMatchTextContent("Unable to save ticket type");
    await expect.element(name).toHaveValue("Outage");
    await expect.element(page.getByRole("button", { name: "Cancel" }).first()).toBeEnabled();

    await userEvent.click(page.getByRole("button", { name: "Leave" }));
    await expect.element(page.getByText("Another page")).toBeVisible();
    update.mockClear();
    globalThis.dispatchEvent(new Event("online"));
    // Outlasts the timers that resume a paused mutation.
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(update).not.toHaveBeenCalled();
  },
);
