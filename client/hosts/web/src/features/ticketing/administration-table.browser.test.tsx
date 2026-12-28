import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SDKProvider } from "@taskmigo/sdk-react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { page } from "vitest/browser";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { TicketFieldsManagement } from "./ticket-fields/TicketFieldsManagement.tsx";
import { TicketTypesManagement } from "./ticket-types/TicketTypesManagement.tsx";

// next/link reads build-time variables that only the Next.js compiler replaces.
vi.hoisted(() => Object.assign(globalThis, { process: { env: {} } }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const list = (data: unknown[]) => async () => ({ ok: true, value: { success: true, data, meta: {} } });

const entry = (name: string) => ({
  id: name,
  key: name.toLowerCase(),
  name,
  labels: { en: name },
  dataType: "STRING",
  status: "ACTIVE",
  color: "blue",
  icon: "ticket",
});

const data = [entry("Hardware"), entry("Software")];
const sdk = { ticketFields: { list: list(data) }, ticketTypes: { list: list(data) } } as never;

test.each([
  ["Ticket Fields", TicketFieldsManagement],
  ["Ticket Types", TicketTypesManagement],
])(
  "the %s list drops its filter and sorting when it is left, and reports no console error",
  {
    meta: {
      requirement: ["TICKET-TYPE-UI-0001"],
      issue: ["taskmigo/taskmigo#667", "taskmigo/taskmigo#671"],
      testcase: ["TKT-442:e1c2c4aO"],
    },
  },
  async (_, Management) => {
    const consoleError = vi.spyOn(console, "error");
    const client = new QueryClient();

    const screen = (open: boolean) => (
      <IntlTestProvider>
        <QueryClientProvider client={client}>
          <SDKProvider sdk={sdk}>{open && <Management />}</SDKProvider>
        </QueryClientProvider>
      </IntlTestProvider>
    );

    const { rerender } = render(screen(true));
    const hardware = page.getByRole("link", { name: "Hardware" });
    const software = page.getByRole("link", { name: "Software" });

    await expect.element(software).toBeVisible();
    await page.getByRole("button", { name: "Filter", exact: true }).click();
    await page.getByLabelText("Name", { exact: true }).fill("hard");
    await page.getByRole("button", { name: "Apply filters" }).click();
    await expect.element(software).not.toBeInTheDocument();
    await page.getByRole("button", { name: "Sort", exact: true }).click();
    await page.getByRole("button", { name: "Sort direction 1: Ascending" }).click();
    await page.getByRole("button", { name: "Apply sorting" }).click();
    await expect.element(page.getByRole("button", { name: "Sort (1)" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Filter (1)" })).toBeVisible();

    rerender(screen(false));
    await expect.element(hardware).not.toBeInTheDocument();
    rerender(screen(true));

    await expect.element(software).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Filter", exact: true })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Sort", exact: true })).toBeVisible();
    expect(consoleError).not.toHaveBeenCalled();
  },
);
