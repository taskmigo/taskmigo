import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import "#/test/application-styles.ts";
import { AccessPlaceContext } from "#/features/identity/access-resource/access-place.ts";
import { WorkOrganizationContext } from "#/internal/runtime/organization/work-organization.ts";
import { AllowedUi } from "#/test/AllowedUi.tsx";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { AccessRuleList } from "./AccessRuleList.tsx";
import { CreateAccessRule } from "./CreateAccessRule.tsx";
import { Browsers, Features } from "../../../../../test/tags";

const push = vi.hoisted(() => {
  // next/link reads build-time variables that only the Next.js compiler replaces.
  Object.assign(globalThis, { process: { env: {} } });

  return vi.fn();
});

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("#/internal/runtime/session/session-recovery.ts", () => ({ useSessionRecovery: () => () => false }));

afterEach(cleanup);

const organizationId = "11111111-1111-4111-8111-111111111111";

const ok = (data: unknown) => ({
  ok: true,
  value: {
    success: true,
    data,
    meta: {
      pagination: {
        offset: { currentPage: 1, pageSize: 20, totalItems: Array.isArray(data) ? data.length : 0, totalPages: 1 },
      },
    },
  },
});

async function open(children: ReactNode, sdk: Record<string, unknown>) {
  await page.viewport(390, 844);

  render(
    <IntlTestProvider>
      <AllowedUi>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <SDKProvider sdk={sdk as never}>
            <WorkOrganizationContext value={{ id: organizationId, key: "acme", readOnly: false }}>
              <AccessPlaceContext value={{ organizationId, readOnly: false }}>
                <DialogScope>{children}</DialogScope>
              </AccessPlaceContext>
            </WorkOrganizationContext>
          </SDKProvider>
        </QueryClientProvider>
      </AllowedUi>
    </IntlTestProvider>,
  );
}

const expectNoSidewaysScroll = () =>
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth);

describe("access rules on a phone", { tags: [Features.Access, Browsers.Touch] }, () => {
  test(
    "the list scrolls inside its own table up to Applies to, and the page does not scroll sideways",
    { meta: { requirement: ["AUTHORIZATION-UI-0001"], testcase: ["ACCESS-TC-0280:v511O2lF"] } },
    async () => {
      await open(<AccessRuleList />, {
        statements: {
          list: async () =>
            ok([
              {
                id: "s1",
                code: "organization_ticket_read_everything",
                description: "Everybody who works for the organization may read every ticket of it.",
                effect: "ALLOW",
                scope: "REQUEST",
                target: { api: { method: "GET", path: "/api/v0/tickets" } },
                appliesTo: { kind: "ORGANIZATION" },
              },
            ]),
        },
        statementPlayground: { operations: async () => ok({ operations: [] }) },
      });

      const cells = page.getByRole("row", { name: /organization_ticket_read_everything/ }).getByRole("cell");
      await expect.element(cells.nth(5)).toHaveTextContent("One Organization");
      expectNoSidewaysScroll();

      for (const [index, text] of [
        [2, "ALLOW"],
        [3, "REQUEST"],
        [4, "GET /api/v0/tickets"],
        [5, "One Organization"],
      ] as const) {
        const cell = cells.nth(index);
        await expect.element(cell).toHaveTextContent(text);
        cell.element().scrollIntoView({ block: "nearest", inline: "nearest" });
        const bounds = cell.element().getBoundingClientRect();
        expect(bounds.left).toBeGreaterThanOrEqual(-1);
        expect(bounds.right).toBeLessThanOrEqual(391);
      }

      // Only the table moved.
      expect(window.scrollX).toBe(0);
      expectNoSidewaysScroll();
    },
  );

  test(
    "a UI rule is added by tapping its effect, scope and part, and those values are sent",
    {
      tags: [Features.Organizations],
      meta: {
        requirement: ["AUTHORIZATION-UI-0006", "AUTHORIZATION-FR-0021"],
        testcase: ["ACCESS-ASSIGNMENT-TC-0009:EfpnqTAF"],
      },
    },
    async () => {
      const create = vi.fn(async (_input: object) => ok({ id: "rule" }));

      await open(<CreateAccessRule />, {
        statements: { create },
        uiAccess: {
          resources: async () =>
            ok({
              manifestVersion: "v1",
              resources: [{ id: "tickets.page", label: "Tickets page", context: "organization" }],
              families: [],
            }),
        },
      });

      await userEvent.fill(page.getByRole("textbox", { name: "Code *" }), "hide_tickets");
      await userEvent.click(page.getByRole("combobox", { name: "Effect" }));
      await userEvent.click(page.getByRole("option", { name: "Deny" }));
      await userEvent.click(page.getByRole("combobox", { name: "Scope" }));
      await userEvent.click(page.getByRole("option", { name: "UI" }));
      expectNoSidewaysScroll();
      await userEvent.click(page.getByRole("combobox", { name: "Part" }));
      expectNoSidewaysScroll();
      await userEvent.click(page.getByRole("option", { name: "Tickets page · tickets.page" }));
      await expect.element(page.getByRole("textbox", { name: "Resource" })).toHaveValue("tickets.page");
      await userEvent.fill(page.getByRole("textbox", { name: "Condition" }), "return true;");
      expectNoSidewaysScroll();
      await userEvent.click(page.getByRole("button", { name: "Add access rule" }));

      await expect
        .poll(() => create.mock.lastCall?.[0])
        .toEqual({
          code: "hide_tickets",
          effect: "deny",
          scope: "ui",
          target: { ui: { resource: "tickets.page" } },
          policy: "return true;",
        });
    },
  );
});
