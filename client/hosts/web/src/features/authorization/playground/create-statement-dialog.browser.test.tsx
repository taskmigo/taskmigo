import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { PlaygroundDraft } from "@taskmigo/protocol";
import { SDKProvider } from "@taskmigo/sdk-react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { CreateStatementDialog } from "./CreateStatementDialog.tsx";

afterEach(cleanup);

const draft: PlaygroundDraft = { effect: "deny", scope: "object", method: "GET", path: "/x", policy: "true" };

test("a taken code keeps the entries, and the trimmed values are sent", async () => {
  const createStatement = vi
    .fn()
    .mockResolvedValueOnce({ ok: false, status: 409 })
    .mockResolvedValueOnce({ ok: true, value: { success: true, data: { id: "s1" } } });

  const onCreated = vi.fn();

  render(
    <IntlTestProvider>
      <QueryClientProvider client={new QueryClient()}>
        <SDKProvider sdk={{ statementPlayground: { createStatement } } as never}>
          <CreateStatementDialog open onOpenChange={vi.fn()} draft={draft} roleNames={[]} onCreated={onCreated} />
        </SDKProvider>
      </QueryClientProvider>
    </IntlTestProvider>,
  );

  const code = page.getByRole("textbox", { name: "Code" });
  const create = page.getByRole("button", { name: "Create" });

  await expect.element(create).toBeDisabled();
  await userEvent.fill(code, " ticket_deny ");
  await userEvent.fill(page.getByRole("textbox", { name: "Description" }), " Blocks reading. ");
  await userEvent.click(create);
  await expect.element(page.getByRole("alert")).toHaveTextContent("Another Statement already has this code.");
  await expect.element(code).toHaveValue(" ticket_deny ");
  await userEvent.click(create);

  await vi.waitFor(() => expect(onCreated).toHaveBeenCalledExactlyOnceWith("ticket_deny"));

  expect(createStatement).toHaveBeenLastCalledWith({
    code: "ticket_deny",
    description: "Blocks reading.",
    statement: draft,
  });
});
