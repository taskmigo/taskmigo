import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { PlaygroundInput } from "@taskmigo/protocol";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import "#/test/application-styles.ts";
import { AllowedUi } from "#/test/AllowedUi.tsx";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { fields, operations } from "./playground-fixtures.ts";
import { StatementPlayground } from "./StatementPlayground.tsx";
import { Browsers, Features } from "../../../../../../test/tags";

afterEach(cleanup);

const ok = <Data,>(data: Data) => ({ ok: true, value: { success: true, data } });
const standard = { id: "00000000-0000-5000-8000-000000000001", key: "default", name: "Default", status: "ACTIVE" };
const roles = Array.from({ length: 12 }, (_, index) => ({ id: `r${index + 1}`, name: `Support ${index + 1}` }));

const longCondition = Array.from({ length: 40 }, (_, index) => `object.severity == "level_${index + 1}"`).join("\n|| ");

const allowUpdate = {
  id: "s1",
  code: "ticket_update",
  description: "Allows updates.",
  effect: "ALLOW",
  scope: "OBJECT",
  target: { api: { method: "PATCH", path: ".*" } },
  policy: longCondition,
};

/** Everyone may update Tickets, and a draft refuses the critical ones. */
async function run({ inputs, draft }: { draft?: unknown; inputs: PlaygroundInput[] }) {
  return ok({
    draftError: undefined,
    statements: [allowUpdate],
    results: inputs.map(({ object }) => {
      const blocks = object?.["severity"] === "critical";

      return {
        problems: [],
        principal: { id: "0198b1c2-0000-7000-8000-000000000001", username: "linh.tran" },
        current: { allowed: true, decidedIn: "OBJECT" },
        ...(draft !== undefined && { withDraft: { allowed: !blocks, decidedIn: "OBJECT" }, draftReach: "EVALUATED" }),
        objectEvaluated: true,
        statements: [
          {
            statementId: "s1",
            outcome: "ALLOWS",
            comparesAbsent: false,
            decidesCurrent: true,
            decidesWithDraft: !blocks,
            sources: roles.map((role, index) => ({
              role,
              groups: index === 11 ? [{ id: "g1", name: "Operations" }] : [],
            })),
          },
        ],
      };
    }),
  });
}

async function open() {
  await page.viewport(390, 844);

  const sdk = {
    statementPlayground: { operations: vi.fn(async () => ok({ operations })), run: vi.fn(run) },
    ticketFields: { list: async () => ok(fields) },
    ticketTypes: { list: async () => ok([]) },
    users: { list: async () => ok([]) },
    organizations: { available: async () => ok([standard]) },
  } as never;

  render(
    <IntlTestProvider>
      <AllowedUi>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <SDKProvider sdk={sdk}>
            <DialogScope>
              <StatementPlayground />
            </DialogScope>
          </SDKProvider>
        </QueryClientProvider>
      </AllowedUi>
    </IntlTestProvider>,
  );
}

const input = (severity: string) =>
  `{"user": "linh.tran", "request": "PATCH /api/v0/tickets/t-42", "object": {"severity": "${severity}"}}`;

/** Clears the document with keys first: `fill` over several lines loses the text in Firefox. */
async function writeInput(name: string, source: string) {
  const editor = page.getByRole("textbox", { name: "JSON of " + name });
  await userEvent.click(editor);
  await userEvent.keyboard("{ControlOrMeta>}a{/ControlOrMeta}{Backspace}");
  await userEvent.fill(editor, source);
}

const tap = (name: string) => userEvent.click(page.getByRole("button", { name, exact: true }));

/** Scrolls to one edge of an element and expects that edge inside the window. */
function reach(element: Element, edge: "start" | "end") {
  element.scrollIntoView({ block: edge, inline: "nearest" });
  const bounds = element.getBoundingClientRect();
  const at = edge === "start" ? bounds.top : bounds.bottom;

  expect(at).toBeGreaterThanOrEqual(-1);
  expect(at).toBeLessThanOrEqual(window.innerHeight + 1);
  expect(bounds.left).toBeGreaterThanOrEqual(-1);
  expect(bounds.right).toBeLessThanOrEqual(window.innerWidth + 1);
}

const expectNoSidewaysScroll = () =>
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(document.documentElement.clientWidth);

describe(
  "the Statement playground on a phone",
  {
    tags: [Features.Access, Browsers.Touch],
    meta: { requirement: ["AUTHORIZATION-UI-0003"] },
    // Many steps, which WebKit needs several times longer for on a busy machine.
    timeout: 30_000,
  },
  () => {
    test(
      "a tap on a Statement opens all of it, and closing it returns to the Statement",
      { meta: { testcase: ["ACCESS-DIAGNOSTICS-TC-0003:E5cAyyIb"] } },
      async () => {
        await open();
        await writeInput("Input 1", input("low"));
        await tap("Run all");

        const statement = page.getByRole("button", { name: "ticket_update" });
        await userEvent.click(statement);

        const dialog = page.getByRole("dialog", { name: "ticket_update" });
        const condition = dialog.getByText('object.severity == "level_1"', { exact: false }).first();
        const lastHolder = dialog.getByText("Role Support 12", { exact: true });
        await expect.element(lastHolder).toBeInTheDocument();
        // The dialog ends inside the window, so what it holds is reached by scrolling it.
        await expect.poll(() => dialog.element().getBoundingClientRect().bottom).toBeLessThanOrEqual(844);
        expect(dialog.element().getBoundingClientRect().top).toBeGreaterThanOrEqual(0);

        reach(condition.element(), "start");
        reach(condition.element(), "end");

        for (const { name } of roles) {
          reach(dialog.getByText(`Role ${name}`, { exact: true }).element(), "end");
        }

        reach(dialog.getByText("Group Operations", { exact: true }).element(), "end");

        await userEvent.click(dialog.getByRole("button", { name: "Close" }));
        await expect.element(dialog).not.toBeInTheDocument();
        await expect.element(statement).toHaveFocus();
      },
    );

    test(
      "a tap on another input shows its JSON and result, and every decision of it can be reached",
      { meta: { testcase: ["ACCESS-DIAGNOSTICS-TC-0004:n3Z1-cUm"] } },
      async () => {
        await open();
        await userEvent.fill(page.getByRole("textbox", { name: "API path" }), "/api/v0/tickets/.*");
        await userEvent.click(page.getByRole("combobox", { name: "Method" }));
        await userEvent.click(page.getByRole("option", { name: "PATCH" }));
        await userEvent.fill(page.getByRole("textbox", { name: "Condition" }), 'object.severity == "critical"');
        await writeInput("Input 1", input("low"));
        await tap("Add input");
        await writeInput("Input 2", input("critical"));
        await userEvent.click(page.getByRole("combobox", { name: "Expected" }));
        await userEvent.click(page.getByRole("option", { name: "Not allowed" }));
        await tap("Run all");
        await expect.element(page.getByRole("heading", { name: "Result: Input 2" })).toBeInTheDocument();

        await tap("Input 1");
        await expect.element(page.getByRole("textbox", { name: "JSON of Input 1" })).toMatchTextContent('"low"');
        await expect.element(page.getByRole("heading", { name: "Result: Input 1" })).toBeInTheDocument();

        await tap("Input 2");
        await expect.element(page.getByRole("textbox", { name: "JSON of Input 2" })).toMatchTextContent('"critical"');
        await expect.element(page.getByRole("heading", { name: "Result: Input 2" })).toBeInTheDocument();

        const cells = page.getByRole("row", { name: /^Input 2/ }).getByRole("cell");
        await expect.element(cells.nth(1)).toHaveTextContent("Allowed");
        await expect.element(cells.nth(2)).toHaveTextContent("Not allowed");
        await expect.element(cells.nth(4).getByLabelText("As expected")).toBeInTheDocument();

        for (const cell of [cells.nth(1), cells.nth(2), cells.nth(4)]) {
          reach(cell.element(), "end");
        }

        expectNoSidewaysScroll();
        expect(window.scrollX).toBe(0);
      },
    );
  },
);
