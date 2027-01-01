import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { AclLogDetail as Detail } from "@taskmigo/protocol";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import "#/test/application-styles.ts";
import { AllowedUi } from "#/test/AllowedUi.tsx";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { AclLogDetail } from "./AclLogDetail.tsx";
import { AclLogList } from "./AclLogList.tsx";
import { refused, requestId, tookPart } from "./acl-log-fixtures.ts";
import { Browsers, Features } from "../../../../../../test/tags";

// next/link reads build-time variables that only the Next.js compiler replaces.
vi.hoisted(() => Object.assign(globalThis, { process: { env: {} } }));

afterEach(cleanup);

const list = <Item,>(data: Item[]) => ({
  ok: true,
  value: {
    success: true,
    data,
    meta: { pagination: { offset: { page: 1, pageSize: 20, totalItems: data.length, totalPages: 1 } } },
  },
});

async function open(content: ReactNode, detail: Detail = refused) {
  await page.viewport(390, 844);

  const aclLogs = {
    list: vi.fn(async () => list([refused.entry])),
    get: vi.fn(async () => ({ ok: true, value: { success: true, data: detail, meta: {} } })),
    statements: vi.fn(async () => list(tookPart)),
  };

  render(
    <IntlTestProvider>
      <AllowedUi>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <SDKProvider sdk={{ aclLogs } as never}>
            <DialogScope>{content}</DialogScope>
          </SDKProvider>
        </QueryClientProvider>
      </AllowedUi>
    </IntlTestProvider>,
  );
}

const expectNoSidewaysScroll = () =>
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth);

describe(
  "the ACL log on a phone",
  { tags: [Features.Access, Browsers.Touch], meta: { requirement: ["AUTHORIZATION-UI-0004"] } },
  () => {
    test(
      "each request shows its Request ID, User, action and result, and a tap on the ID opens its page",
      { meta: { testcase: ["ACCESS-DIAGNOSTICS-TC-0005:ka2I87up"] } },
      async () => {
        await open(<AclLogList userId="u1" />);

        const request = page.getByRole("listitem").filter({ hasText: requestId });
        await expect.element(request).toBeVisible();

        for (const shown of ["Linh Trần", "PATCH /api/v0/tickets/t-42", "Not allowed"]) {
          await expect.element(request).toMatchTextContent(shown);
        }

        const opened: (string | null | undefined)[] = [];

        const stay = (event: Event) => {
          event.preventDefault();
          opened.push((event.target as Element).closest("a")?.getAttribute("href"));
        };

        // The link would leave the test page.
        document.addEventListener("click", stay, { capture: true });

        try {
          await userEvent.click(request.getByRole("link", { name: requestId }));
          expect(opened).toEqual([`/instance/access-logs/${requestId}`]);
        } finally {
          document.removeEventListener("click", stay, { capture: true });
        }

        expectNoSidewaysScroll();
      },
    );

    test(
      "every input tab opens by touch, and a long header value can be read in full",
      { meta: { testcase: ["ACCESS-DIAGNOSTICS-TC-0006:FjOg3Lrq"] } },
      async () => {
        const value = "a".repeat(500);

        await open(<AclLogDetail id={requestId} />, {
          ...refused,
          input: { ...refused.input, requestHeaders: [{ name: "x-trace", value }] },
        });

        const tabs = ["Read by Statements", "Request Header", "Cookie", "Request Body", "Response Header"];

        for (const name of tabs) {
          const tab = page.getByRole("tab", { name, exact: true });
          await userEvent.click(tab);
          await expect.element(tab).toHaveAttribute("aria-selected", "true");
          await expect.element(page.getByRole("tabpanel").first()).toBeVisible();
        }

        await userEvent.click(page.getByRole("tab", { name: "Request Header", exact: true }));
        const cell = page.getByRole("cell", { name: value, exact: true });
        await expect.element(cell).toBeVisible();

        const bounds = cell.element().getBoundingClientRect();
        expect(bounds.left).toBeGreaterThanOrEqual(0);
        expect(bounds.right).toBeLessThanOrEqual(390);

        // Nothing around the value hides or scrolls a part of it.
        for (let element: Element | null = cell.element(); element; element = element.parentElement) {
          if (getComputedStyle(element).overflowX !== "visible") {
            expect(element.scrollWidth).toBeLessThanOrEqual(element.clientWidth + 1);
          }
        }

        expectNoSidewaysScroll();
      },
    );
  },
);
