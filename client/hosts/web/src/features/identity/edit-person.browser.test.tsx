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
  { meta: { requirement: ["USER-UI-0005"], testcase: ["PEOPLE-TC-0017:uYr5JWAJ"] } },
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
  { meta: { requirement: ["AUTHORIZATION-FR-0017", "USER-UI-0005"], testcase: ["ACCESS-TC-0040:4LFKme9D"] } },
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

test(
  "the Group everyone belongs to cannot be removed, also while other Groups are chosen",
  { meta: { requirement: ["USER-UI-0005", "GROUP-FR-0003"], testcase: ["PEOPLE-TC-0069:lqDi1Sye"] } },
  async () => {
    const global = { id: "g1", code: "global", displayName: "Global", mandatory: true };
    const other = { id: "g2", code: "engineering", displayName: "Engineering" };
    const update = vi.fn(async (_input: unknown) => ({ ok: true, value: { success: true } }));
    const member = { ...person, groups: { assigned: [global, other], inherited: [] } };

    render(
      <IntlTestProvider>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <SDKProvider
            sdk={
              {
                users: { get: async () => ({ ok: true, value: { success: true, data: member } }), update },
                groups: { list: async () => ({ ok: true, value: { data: [global, other], meta: {} } }) },
              } as never
            }
          >
            <DialogScope>
              <EditPerson id="p1" />
            </DialogScope>
          </SDKProvider>
        </QueryClientProvider>
      </IntlTestProvider>,
    );

    await expect.element(page.getByRole("button", { name: "Remove Engineering" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Remove Global" })).not.toBeInTheDocument();

    await userEvent.click(page.getByRole("button", { name: "Add groups" }));
    await expect.element(page.getByRole("checkbox", { name: /Global/ })).toBeDisabled();
    await expect.element(page.getByRole("checkbox", { name: /Global/ })).toBeChecked();
    await userEvent.click(page.getByRole("button", { name: "Cancel" }));

    await userEvent.click(page.getByRole("button", { name: "Remove Engineering" }));
    await userEvent.click(page.getByRole("button", { name: "Save changes" }));
    await userEvent.click(page.getByRole("button", { name: "Confirm and save" }));

    await vi.waitFor(() => expect(update).toHaveBeenCalledOnce());
    expect(update.mock.calls[0]?.[0]).toEqual({ id: "p1", groupIds: ["g1"] });
  },
);
