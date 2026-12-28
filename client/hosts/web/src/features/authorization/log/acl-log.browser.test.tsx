import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { AclLogDetail as Detail, AclLogStatement } from "@taskmigo/protocol";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { AclLogDetail } from "./AclLogDetail.tsx";
import { AclLogList } from "./AclLogList.tsx";
import { delegation, didNotTakePart, filters, refused, requestId, tookPart } from "./acl-log-fixtures.ts";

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

type StatementsInput = { tookPart: boolean; basic?: { scope?: string } };

const stage = ({ tookPart: part, basic }: StatementsInput, taken: AclLogStatement[]) =>
  (part ? taken : didNotTakePart).filter(({ statement }) => !basic?.scope || statement.scope === basic.scope);

function open(content: ReactNode, overrides = {}) {
  const aclLogs = {
    list: vi.fn(async () => list([refused.entry])),
    get: vi.fn(async (): Promise<unknown> => ({ ok: true, value: { success: true, data: refused, meta: {} } })),
    statements: vi.fn(async (input: StatementsInput) => list(stage(input, tookPart))),
    ...overrides,
  };

  render(
    <IntlTestProvider>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <SDKProvider sdk={{ aclLogs } as never}>
          <DialogScope>{content}</DialogScope>
        </SDKProvider>
      </QueryClientProvider>
    </IntlTestProvider>,
  );

  return aclLogs;
}

const found = (detail: Partial<Detail>) => ({
  get: async () => ({ ok: true, value: { success: true, data: { ...refused, ...detail }, meta: {} } }),
});

describe(
  "ACL log",
  { meta: { requirement: ["AUTHORIZATION-FR-0015", "AUTHORIZATION-UI-0004"], issue: ["taskmigo/taskmigo#633"] } },
  () => {
    test("a listed request links to its own page", async () => {
      open(<AclLogList userId="u1" />);

      const row = page.getByRole("row", { name: /linh/i });

      await expect.element(row).toHaveTextContent("Not allowed");

      await expect
        .element(row.getByRole("link", { name: requestId }))
        .toHaveAttribute("href", `/access/logs/${requestId}`);
    });

    test("shows the Statement that refused the request, where it comes from and what it compared", async () => {
      open(<AclLogDetail id={requestId} />);

      const deciding = page.getByRole("row", { name: /ticket_critical_locked/ });

      await expect.element(page.getByRole("heading", { level: 1 })).toHaveTextContent(requestId);
      await expect.element(deciding).toHaveTextContent("Decides the result");

      await expect
        .element(page.getByRole("row", { name: /ticket_update/ }))
        .not.toHaveTextContent("Decides the result");

      await userEvent.click(deciding.getByRole("button", { name: "ticket_critical_locked" }));
      const dialog = page.getByRole("dialog");

      await expect.element(dialog).toHaveTextContent("Critical Tickets cannot be edited.");
      await expect.element(dialog).toHaveTextContent('object.severity == "critical"');
      await expect.element(dialog).toHaveTextContent("Operations");
    });

    test(
      "keeps the decision about the API call apart from the one about the object",
      { meta: { testcase: ["TKT-177:TRdvcXo5"] } },
      async () => {
        open(<AclLogDetail id={requestId} />);

        const call = page.getByRole("region", { name: "1. Calling the API" });
        const data = page.getByRole("region", { name: "2. Access to the data" });

        await expect.element(call.getByRole("row", { name: /ticket_call/ })).toHaveTextContent("Decides the result");
        await expect.element(call).not.toHaveTextContent("Not allowed");
        await expect.element(call).not.toHaveTextContent("ticket_critical_locked");
        await expect.element(data).toHaveTextContent("Not allowed");
        await expect.element(data.getByRole("row", { name: /ticket_critical_locked/ })).toBeVisible();
        await expect.element(data).not.toHaveTextContent("ticket_call");
      },
    );

    test("shows which records a list request could return", async () => {
      open(<AclLogDetail id={requestId} />, {
        ...found({ entry: { ...refused.entry, allowed: true }, object: { state: "COLLECTION", values: {} } }),
        statements: async (input: StatementsInput) => list(stage(input, filters)),
      });

      const data = page.getByRole("region", { name: "2. Access to the data" });

      await expect.element(data).toHaveTextContent("Filters the list");
      await expect.element(data.getByRole("row", { name: /ticket_see_all/ })).toHaveTextContent("Shows matching");

      const hidden = data.getByRole("row", { name: /ticket_hide_security/ });

      await expect.element(hidden).toHaveTextContent("Hides matching");
      await expect.element(hidden).toHaveTextContent('object.type == "security"');
    });

    test(
      "shows the decision about the access that a request gives as its own step",
      { meta: { issue: ["taskmigo/taskmigo#702"], testcase: ["TKT-800:bFWlE4X1"] } },
      async () => {
        open(<AclLogDetail id={requestId} />, {
          ...found({
            entry: { ...refused.entry, decidedIn: "DELEGATION" },
            statements: { tookPart: 4, didNotTakePart: 1, deciding: 0 },
          }),
          statements: async (input: StatementsInput) => list(stage(input, [...tookPart, ...delegation])),
        });

        const access = page.getByRole("region", { name: "3. Giving access" });

        await expect.element(access).toHaveTextContent("No Allow Statement lets this User give the access");
        await expect.element(access.getByRole("row", { name: /administrator_delegation/ })).toBeVisible();
        await expect.element(access).not.toHaveTextContent("ticket_update");
      },
    );

    test(
      "has no step for the access when the request gives none",
      { meta: { testcase: ["TKT-800:bFWlE4X1"] } },
      async () => {
        open(<AclLogDetail id={requestId} />);

        await expect.element(page.getByRole("region", { name: "2. Access to the data" })).toBeVisible();
        await expect.element(page.getByRole("region", { name: "3. Giving access" })).not.toBeInTheDocument();
      },
    );

    test.each([
      ["Not reached", { allowed: false, decidedIn: "REQUEST" as const }, "NONE" as const],
      ["Not applicable", { allowed: true, decidedIn: "REQUEST" as const }, "NONE" as const],
      ["Object does not exist", { allowed: true, decidedIn: "REQUEST" as const }, "MISSING" as const],
    ])("says %s when no Statement judged data", async (text, entry, state) => {
      open(
        <AclLogDetail id={requestId} />,
        found({ entry: { ...refused.entry, ...entry }, object: { state, values: {} } }),
      );

      const data = page.getByRole("region", { name: "2. Access to the data" });

      await expect.element(data).toHaveTextContent(text);
      await expect.element(data.getByRole("table")).not.toBeInTheDocument();
    });

    test(
      "separates the Statements that did not take part and says why",
      { meta: { testcase: ["TKT-177:TRdvcXo5"] } },
      async () => {
        const { statements } = open(<AclLogDetail id={requestId} />);

        await userEvent.click(page.getByRole("tab", { name: /Did not take part/ }));

        await expect.element(page.getByRole("row", { name: /user_read/ })).toHaveTextContent("Different API");

        expect(statements).toHaveBeenLastCalledWith(
          expect.objectContaining({ id: requestId, tookPart: false }),
          expect.anything(),
        );
      },
    );

    test("shows the masked request in tabs", async () => {
      open(<AclLogDetail id={requestId} />);

      await userEvent.click(page.getByRole("tab", { name: "Cookie" }));
      await expect.element(page.getByRole("row", { name: /session/ })).toHaveTextContent("***");

      await userEvent.click(page.getByRole("tab", { name: "Request Body" }));
      await expect.element(page.getByRole("tabpanel").first()).toHaveTextContent("VPN is down");
    });

    test("says that no Allow matched when nothing decided a refusal", async () => {
      open(<AclLogDetail id={requestId} />, found({ statements: { tookPart: 0, didNotTakePart: 3, deciding: 0 } }));

      await expect.element(page.getByRole("article")).toHaveTextContent("no Allow Statement matches this object");
    });

    test(
      "an error carries the Request ID that an administrator needs",
      { meta: { requirement: ["AUTHORIZATION-UI-0005"], testcase: ["TKT-179:N_pJHFfa"] } },
      async () => {
        const failed = "0198b1c2-0000-7000-8000-0000000000ff";
        open(<AclLogDetail id={requestId} />, { get: async () => ({ ok: false, status: 403, requestId: failed }) });

        await expect
          .element(page.getByRole("alert"))
          .toHaveTextContent(`You do not have access to this resource. Request ID: ${failed}`);
      },
    );
  },
);
