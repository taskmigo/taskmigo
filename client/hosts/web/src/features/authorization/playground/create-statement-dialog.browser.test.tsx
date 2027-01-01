import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { PlaygroundDraft } from "@taskmigo/protocol";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope, useDialogs } from "@taskmigo/ui/Dialogs";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { CreateStatementDialog } from "./CreateStatementDialog.tsx";
import { Browsers, Features } from "../../../../../../test/tags";

afterEach(cleanup);

const draft: PlaygroundDraft = { effect: "deny", scope: "object", method: "GET", path: "/x", policy: "true" };

test(
  "a refused built-in Role keeps the entries, the trimmed values are sent, and the dialog waits for the answer",
  { tags: [Features.Access, Browsers.Fine], meta: { testcase: ["ACCESS-TC-0063:Nh4A1hDY"] } },
  async () => {
    const created = Promise.withResolvers<unknown>();

    const createStatement = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 409 })
      .mockReturnValueOnce(created.promise);

    const onCreated = vi.fn();

    function OpenCreate() {
      const { open } = useDialogs();
      const start = async () => onCreated(await open(CreateStatementDialog, { draft, roleNames: [] }));

      return (
        <button type="button" onClick={() => void start()}>
          Open
        </button>
      );
    }

    render(
      <IntlTestProvider>
        <QueryClientProvider client={new QueryClient()}>
          <SDKProvider sdk={{ statementPlayground: { createStatement } } as never}>
            <DialogScope>
              <OpenCreate />
            </DialogScope>
          </SDKProvider>
        </QueryClientProvider>
      </IntlTestProvider>,
    );

    await userEvent.click(page.getByRole("button", { name: "Open" }));

    const code = page.getByRole("textbox", { name: "Code" });
    const create = page.getByRole("button", { name: "Create" });

    await expect.element(create).toBeDisabled();
    await userEvent.fill(code, " ticket_deny ");
    await userEvent.fill(page.getByRole("textbox", { name: "Description" }), " Blocks reading. ");
    await userEvent.click(create);

    await expect
      .element(page.getByRole("alert"))
      .toMatchTextContent("A chosen Role is built in and cannot be changed.");

    await expect.element(code).toHaveValue(" ticket_deny ");
    await userEvent.click(create);
    await expect.poll(() => createStatement.mock.calls.length).toBe(2);

    // Closing now would hide whether the Statement was created.
    await userEvent.keyboard("{Escape}");
    await new Promise((resolve) => setTimeout(resolve, 300));
    await expect.element(page.getByRole("dialog")).toBeVisible();
    created.resolve({ ok: true, value: { success: true, data: { id: "s1" } } });

    await vi.waitFor(() => expect(onCreated).toHaveBeenCalledExactlyOnceWith("ticket_deny"));

    expect(createStatement).toHaveBeenLastCalledWith({
      code: "ticket_deny",
      description: "Blocks reading.",
      statement: draft,
    });
  },
);
