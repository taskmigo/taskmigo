import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SDKProvider } from "@taskmigo/sdk-react";
import { cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { OrderSettings } from "#/features/account/OrderSettings.tsx";
import { AllowedUi } from "#/test/AllowedUi.tsx";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { CommentRetention } from "./CommentRetention.tsx";
import { Browsers, Features } from "../../../../../test/tags";

afterEach(cleanup);

const ok = (data: unknown) => ({ ok: true, value: { success: true, data, meta: {} } });

function open(content: ReactNode, sdk: object) {
  render(
    <IntlTestProvider>
      <AllowedUi>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <SDKProvider sdk={sdk as never}>{content}</SDKProvider>
        </QueryClientProvider>
      </AllowedUi>
    </IntlTestProvider>,
  );
}

test(
  "the retention setting takes whole days and is hidden from those who may not read it",
  {
    tags: [Features.Tickets, Browsers.Fine],
    meta: { requirement: ["TICKET-FR-0015"], testcase: ["TICKET-SCREENS-TC-0170:2oA5tugR"] },
  },
  async () => {
    const change = vi.fn(async ({ days }: { days: number }) => ok({ days }));
    const configuration = { getCommentRetention: async () => ok({ days: 7 }), changeCommentRetention: change };
    open(<CommentRetention />, { configuration });

    const days = page.getByRole("spinbutton");
    await expect.element(days).toHaveValue(7);
    await userEvent.fill(days, "0");
    await userEvent.click(page.getByRole("button", { name: "Save" }));
    await expect.element(page.getByRole("alert")).toBeVisible();
    expect(change).not.toHaveBeenCalled();

    await userEvent.fill(days, "30");
    await userEvent.click(page.getByRole("button", { name: "Save" }));
    await expect.element(page.getByRole("status")).toHaveTextContent("Saved.");
    expect(change).toHaveBeenCalledWith({ days: 30 });

    cleanup();
    const refused = vi.fn(async () => ({ ok: false, status: 403 }));
    open(<CommentRetention />, { configuration: { getCommentRetention: refused } });
    await expect.poll(() => refused.mock.settledResults).toHaveLength(1);
    await expect.element(page.getByRole("spinbutton")).not.toBeInTheDocument();
  },
);

test(
  "both orders start newest first and are saved one by one",
  { tags: [Features.Tickets, Browsers.Fine], meta: { requirement: ["TICKET-FR-0012"] } },
  async () => {
    const change = vi.fn(async () => ok({}));
    open(<OrderSettings />, { accountSettings: { get: async () => ok({}), change } });

    const comments = page.getByRole("combobox", { name: "Comment order" });
    await expect.element(page.getByRole("combobox", { name: "Discussion order" })).toMatchTextContent("Newest first");
    await expect.element(comments).toMatchTextContent("Newest first");
    await userEvent.click(comments);
    await userEvent.click(page.getByRole("option", { name: "Oldest first" }));
    await expect.poll(() => change.mock.calls).toEqual([[{ commentOrder: "asc" }]]);
  },
);
