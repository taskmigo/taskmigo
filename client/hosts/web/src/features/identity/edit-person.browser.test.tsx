import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { EditPerson } from "./EditPerson.tsx";

const push = vi.hoisted(() => {
  // next/link reads build-time variables that only the Next.js compiler replaces.
  Object.assign(globalThis, { process: { env: {} } });

  return vi.fn();
});

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

afterEach(cleanup);

const access = { assigned: [], inherited: [] };

const person = {
  id: "p1",
  username: "ada",
  firstName: "Ada",
  lastName: "Lovelace",
  displayName: "Ada Lovelace",
  emails: ["ada@example.com"],
  groups: access,
  roles: access,
};

const get = async () => ({ ok: true, value: { success: true, data: person } });

test(
  "saving after every change was undone returns to the details without a question",
  { meta: { requirement: ["USER-UI-0005"], testcase: ["TKT-272:yKHPyXqE"] } },
  async () => {
    const update = vi.fn();

    render(
      <IntlTestProvider>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <SDKProvider sdk={{ users: { get, update } } as never}>
            <DialogScope>
              <EditPerson id="p1" />
            </DialogScope>
          </SDKProvider>
        </QueryClientProvider>
      </IntlTestProvider>,
    );

    const name = page.getByRole("textbox", { name: /^First name/ });
    await userEvent.fill(name, "Grace");
    await userEvent.fill(name, "Ada");
    await userEvent.click(page.getByRole("button", { name: "Save changes" }));

    await vi.waitFor(() => expect(push).toHaveBeenCalledExactlyOnceWith("/team/people/p1"));
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    expect(update).not.toHaveBeenCalled();
  },
);

test(
  "a change that is not allowed says so and keeps what was entered",
  { meta: { requirement: ["AUTHORIZATION-FR-0017", "USER-UI-0005"], testcase: ["TKT-138:6kCME8CH"] } },
  async () => {
    render(
      <IntlTestProvider>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <SDKProvider sdk={{ users: { get, update: async () => ({ ok: false, status: 403 }) } } as never}>
            <DialogScope>
              <EditPerson id="p1" />
            </DialogScope>
          </SDKProvider>
        </QueryClientProvider>
      </IntlTestProvider>,
    );

    const name = page.getByRole("textbox", { name: /^First name/ });
    await userEvent.fill(name, "Grace");
    await userEvent.click(page.getByRole("button", { name: "Save changes" }));
    await userEvent.click(page.getByRole("button", { name: "Confirm and save" }));

    await expect
      .element(page.getByRole("alert"))
      .toHaveTextContent("You are not allowed to save these changes. Nothing was saved.");

    await expect.element(name).toHaveValue("Grace");
  },
);
