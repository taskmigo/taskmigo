import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { CreatePerson } from "./CreatePerson.tsx";

vi.hoisted(() => {
  // next/link reads build-time variables that only the Next.js compiler replaces.
  Object.assign(globalThis, { process: { env: {} } });
});

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("#/internal/runtime/session/session-recovery.ts", () => ({ useSessionRecovery: () => () => false }));

afterEach(cleanup);

test(
  "a person that may not be added keeps what was entered and says why",
  { meta: { requirement: ["AUTHORIZATION-FR-0017"], testcase: ["TKT-138:6kCME8CH"] } },
  async () => {
    render(
      <IntlTestProvider>
        <QueryClientProvider client={new QueryClient()}>
          <SDKProvider sdk={{ users: { create: async () => ({ ok: false, status: 403 }) } } as never}>
            <DialogScope>
              <CreatePerson />
            </DialogScope>
          </SDKProvider>
        </QueryClientProvider>
      </IntlTestProvider>,
    );

    await userEvent.fill(page.getByRole("textbox", { name: /^First name/ }), "Ada");
    await userEvent.fill(page.getByRole("textbox", { name: /^Last name/ }), "Lovelace");
    await userEvent.fill(page.getByRole("textbox", { name: /^Username/ }), "ada");
    await userEvent.click(page.getByRole("button", { name: "Add person", exact: true }));

    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("You are not allowed to add this person with the selected access.");

    await expect.element(page.getByRole("textbox", { name: /^Username/ })).toHaveValue("ada");
  },
);
