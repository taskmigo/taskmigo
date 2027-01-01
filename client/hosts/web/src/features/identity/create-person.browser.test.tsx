import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { CreatePerson } from "./CreatePerson.tsx";
import { Browsers, Features } from "../../../../../test/tags";

vi.hoisted(() => {
  // next/link reads build-time variables that only the Next.js compiler replaces.
  Object.assign(globalThis, { process: { env: {} } });
});

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("#/internal/runtime/session/session-recovery.ts", () => ({ useSessionRecovery: () => () => false }));

afterEach(cleanup);

test(
  "a person that may not be added keeps what was entered and says why",
  {
    tags: [Features.Access, Features.People, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-FR-0017"], testcase: ["ACCESS-TC-0040:4LFKme9D"] },
  },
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
    await userEvent.click(page.getByRole("button", { name: "Add user" }));

    await expect
      .element(page.getByText("You are not allowed to add this person with the selected access."))
      .toBeVisible();

    await expect.element(page.getByRole("textbox", { name: /^Username/ })).toHaveValue("ada");
  },
);

test(
  "a new person is shown in the Group everyone belongs to, which is neither removable nor sent",
  {
    tags: [Features.Access, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0001", "USER-FR-0004"], testcase: ["PEOPLE-TC-0073:S9PgAwsL"] },
  },
  async () => {
    const global = { id: "g1", code: "global", displayName: "Global", mandatory: true };
    const create = vi.fn(async (_input: unknown) => ({ ok: true, value: { success: true, data: { id: "p1" } } }));

    render(
      <IntlTestProvider>
        <QueryClientProvider client={new QueryClient()}>
          <SDKProvider
            sdk={
              { users: { create }, groups: { list: async () => ({ ok: true, value: { data: [global] } }) } } as never
            }
          >
            <DialogScope>
              <CreatePerson />
            </DialogScope>
          </SDKProvider>
        </QueryClientProvider>
      </IntlTestProvider>,
    );

    await expect.element(page.getByText("Global")).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Remove Global", exact: false })).not.toBeInTheDocument();

    await userEvent.fill(page.getByRole("textbox", { name: /^First name/ }), "Ada");
    await userEvent.fill(page.getByRole("textbox", { name: /^Last name/ }), "Lovelace");
    await userEvent.fill(page.getByRole("textbox", { name: /^Username/ }), "ada");
    await userEvent.click(page.getByRole("button", { name: "Add user" }));

    await vi.waitFor(() => expect(create).toHaveBeenCalledOnce());

    expect(create).toHaveBeenCalledWith({ firstName: "Ada", lastName: "Lovelace", username: "ada" });
  },
);

test(
  "the Group picker shows the Group everyone belongs to as chosen and not to be unchecked",
  {
    tags: [Features.Access, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0001", "USER-BR-0005"], testcase: ["PEOPLE-TC-0074:SvFXVvAr"] },
  },
  async () => {
    const global = { id: "g1", code: "global", displayName: "Global", mandatory: true };

    render(
      <IntlTestProvider>
        <QueryClientProvider client={new QueryClient()}>
          <SDKProvider
            sdk={{ groups: { list: async () => ({ ok: true, value: { data: [global], meta: {} } }) } } as never}
          >
            <DialogScope>
              <CreatePerson />
            </DialogScope>
          </SDKProvider>
        </QueryClientProvider>
      </IntlTestProvider>,
    );

    await expect.element(page.getByText("Global")).toBeVisible();
    await userEvent.click(page.getByRole("button", { name: "Add groups" }));

    await expect.element(page.getByRole("checkbox", { name: /Global/ })).toBeChecked();
    await expect.element(page.getByRole("checkbox", { name: /Global/ })).toBeDisabled();
  },
);
