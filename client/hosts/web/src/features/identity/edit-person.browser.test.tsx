import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { FeatureTestProvider } from "#/test/FeatureTestProvider.tsx";
import { EditPerson } from "./EditPerson.tsx";
import { Browsers, Features } from "../../../../../test/tags";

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

function openWith(users: object, others: object = {}) {
  render(
    <FeatureTestProvider sdk={{ users, ...others }}>
      <EditPerson id="p1" />
    </FeatureTestProvider>,
  );
}

test(
  "saving after every change was undone returns to the details without a question",
  {
    tags: [Features.Access, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0005"], testcase: ["PEOPLE-TC-0017:uYr5JWAJ"] },
  },
  async () => {
    const update = vi.fn();

    openWith({ get, update });

    const name = page.getByRole("textbox", { name: /^First name/ });
    await userEvent.fill(name, "Grace");
    await userEvent.fill(name, "Ada");
    await userEvent.click(page.getByRole("button", { name: "Save changes" }));

    await vi.waitFor(() => expect(push).toHaveBeenCalledExactlyOnceWith("/instance/users/p1"));
    await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
    expect(update).not.toHaveBeenCalled();
  },
);

test(
  "a change that is not allowed says so and keeps what was entered",
  {
    tags: [Features.Access, Features.People, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-FR-0017", "USER-UI-0005"], testcase: ["ACCESS-TC-0040:4LFKme9D"] },
  },
  async () => {
    openWith({ get, update: async () => ({ ok: false, status: 403 }) });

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
  {
    tags: [Features.Access, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0005", "GROUP-FR-0003"], testcase: ["PEOPLE-TC-0069:lqDi1Sye"] },
  },
  async () => {
    const global = { id: "g1", code: "global", displayName: "Global", mandatory: true };
    const other = { id: "g2", code: "engineering", displayName: "Engineering" };
    const update = vi.fn(async (_input: unknown) => ({ ok: true, value: { success: true } }));
    const member = { ...person, groups: { assigned: [global, other], inherited: [] } };

    openWith(
      { get: async () => ({ ok: true, value: { success: true, data: member } }), update },
      { groups: { list: async () => ({ ok: true, value: { data: [global, other], meta: {} } }) } },
    );

    await expect.element(page.getByRole("button", { name: "Remove Engineering" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Remove Global", exact: false })).not.toBeInTheDocument();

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

test(
  "an inherited role is lost only when nothing that gives it is left",
  {
    tags: [Features.Access, Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0005"], testcase: ["PEOPLE-TC-0245:ov9PTXzR"] },
  },
  async () => {
    const product = { id: "g1", code: "product", displayName: "Product team" };
    const engineering = { id: "g2", code: "engineering", displayName: "Engineering" };
    const via = [product, engineering].map(({ id, displayName }) => ({ kind: "GROUP", id, displayName }));
    const support = { id: "r1", code: "support", displayName: "Customer support", via };

    const member = {
      ...person,
      groups: { assigned: [product, engineering], inherited: [] },
      roles: { assigned: [], inherited: [support] },
    };

    openWith({ get: async () => ({ ok: true, value: { success: true, data: member } }) });

    const role = page.getByRole("listitem").filter({ hasText: "Customer support" });
    await userEvent.click(page.getByRole("button", { name: "Remove Product team" }));
    await expect.element(role).toMatchTextContent("via group Engineering");
    await expect.element(role).toHaveAttribute("data-state", "inherited");

    await userEvent.click(page.getByRole("button", { name: "Remove Engineering" }));
    await expect.element(role).toHaveAttribute("data-state", "lost");
    await expect.element(role.getByText("Customer support", { exact: true })).toHaveClass("line-through");

    await userEvent.click(page.getByRole("button", { name: "Save changes" }));

    await expect
      .element(page.getByRole("dialog", { name: "Confirm changes" }))
      .toMatchTextContent("1 inherited entry will be lost");

    // Undoing one of the two removals is enough to keep the role.
    await userEvent.click(page.getByRole("button", { name: "Keep editing" }));
    await userEvent.click(page.getByRole("button", { name: "Undo" }).nth(1));
    await expect.element(role).toHaveAttribute("data-state", "inherited");
    await expect.element(role).toMatchTextContent("via group Engineering");
  },
);
