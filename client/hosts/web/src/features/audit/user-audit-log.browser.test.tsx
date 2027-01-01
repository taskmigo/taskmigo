import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SDKProvider } from "@taskmigo/sdk-react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { UserAuditLog } from "./UserAuditLog.tsx";
import { Browsers, Features } from "../../../../../test/tags";

afterEach(cleanup);

const events = Array.from({ length: 23 }, (_, index) => ({
  id: `event-${index + 1}`,
  occurredAt: "2026-12-20T10:00:00Z",
  entityId: `person-${String(index + 1).padStart(2, "0")}`,
  operation: "UPDATE",
}));

const listUserLogs = vi.fn(async ({ page: asked, pageSize }: { page: number; pageSize: number }) => ({
  ok: true,
  value: {
    success: true,
    data: events.slice((asked - 1) * pageSize, asked * pageSize),
    meta: { pagination: { offset: { page: asked, pageSize, totalItems: events.length, totalPages: 2 } } },
  },
}));

const shownPeople = () =>
  page
    .getByRole("cell", { name: /^person-/ })
    .elements()
    .map(({ textContent }) => textContent);

const people = (from: number, to: number) => events.slice(from, to).map(({ entityId }) => entityId);

test(
  "User history shows 20 events and the total, and Next and Previous show the events of that page",
  {
    tags: [Features.Audit, Features.People, Browsers.Fine],
    meta: { requirement: ["AUDIT-UI-0001"], testcase: ["AUDIT-TC-0029:t76VkAGE"] },
  },
  async () => {
    render(
      <IntlTestProvider>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <SDKProvider sdk={{ audit: { listUserLogs } } as never}>
            <UserAuditLog />
          </SDKProvider>
        </QueryClientProvider>
      </IntlTestProvider>,
    );

    await expect.element(page.getByText("23 results")).toBeVisible();
    await expect.poll(shownPeople).toEqual(people(0, 20));

    await userEvent.click(page.getByRole("button", { name: "Go to next page" }));
    await expect.poll(shownPeople).toEqual(people(20, 23));

    await userEvent.click(page.getByRole("button", { name: "Go to previous page" }));
    await expect.poll(shownPeople).toEqual(people(0, 20));
  },
);
