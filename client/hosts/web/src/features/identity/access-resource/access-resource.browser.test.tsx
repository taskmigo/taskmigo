import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { page, userEvent } from "vitest/browser";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { AllowedUI } from "#/test/AllowedUi.tsx";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { AccessResourceDetail } from "./AccessResourceDetail.tsx";
import { AccessResourceList } from "./AccessResourceList.tsx";
import { CreateAccessResource } from "./CreateAccessResource.tsx";
import { EditAccessResource } from "./EditAccessResource.tsx";

const push = vi.hoisted(() => {
  // next/link reads build-time variables that only the Next.js compiler replaces.
  Object.assign(globalThis, { process: { env: {} } });

  return vi.fn();
});

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("#/internal/runtime/session/session-recovery.ts", () => ({ useSessionRecovery: () => () => false }));

beforeEach(() => push.mockClear());
afterEach(cleanup);

const groupMeta = { requirement: ["GROUP-UI-0001"] };
const detailMeta = { requirement: ["GROUP-UI-0002", "AUTHORIZATION-UI-0002"] };
const entry = (id: string, displayName: string) => ({ id, code: id.toUpperCase(), displayName });
const support = entry("support", "Customer support");
const developer = entry("developer", "Developer");
const reviewer = entry("reviewer", "Reviewer");
const rows = [entry("engineering", "Engineering"), support, { ...entry("global", "Global"), managed: true }];

const ok = (data: unknown) => ({ ok: true, value: { success: true, data, meta: pageMeta(data) } });
const refused = (status: number) => ({ ok: false, status });

const pageMeta = (data: unknown) => ({
  pagination: {
    offset: { currentPage: 1, pageSize: 20, totalItems: Array.isArray(data) ? data.length : 0, totalPages: 1 },
  },
});

const engineering = {
  ...entry("engineering", "Engineering"),
  description: "Builds the product",
  managed: false,
  groups: { assigned: [support], inherited: [] },
  roles: {
    assigned: [developer],
    inherited: [{ ...reviewer, via: [{ kind: "GROUP", id: support.id, displayName: support.displayName }] }],
  },
};

const administrator = {
  ...entry("administrator", "Administrator"),
  managed: true,
  roles: { assigned: [], inherited: [] },
  statements: {
    assigned: [{ id: "s1", code: "ticket_delete_deny", description: "Prevents deletion.", effect: "DENY" }],
    inherited: [],
  },
};

function open(children: ReactNode, groups: Record<string, unknown>, others: Record<string, unknown> = {}) {
  render(
    <IntlTestProvider>
      <AllowedUI>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <SDKProvider sdk={{ groups, ...others } as never}>
            <DialogScope>{children}</DialogScope>
          </SDKProvider>
        </QueryClientProvider>
      </AllowedUI>
    </IntlTestProvider>,
  );
}

test(
  "select all leaves out what the product installed, and a failed deletion stays selected",
  { meta: { ...groupMeta, testcase: ["PEOPLE-TC-0047:ziPxMgGe"] } },
  async () => {
    const remove = vi.fn(async ({ id }: { id: string }) => (id === "support" ? refused(404) : ok({})));
    open(<AccessResourceList kind="groups" />, { list: async () => ok(rows), delete: remove });

    await expect.element(page.getByRole("checkbox", { name: "Select Global" })).toBeDisabled();
    await userEvent.click(page.getByRole("checkbox", { name: "Select all on this page" }));
    await expect.element(page.getByText("2 selected")).toBeVisible();

    const dialog = page.getByRole("alertdialog");
    await userEvent.click(page.getByRole("button", { name: "Delete" }));
    await userEvent.click(dialog.getByRole("button", { name: "Cancel" }));
    await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(page.getByText("2 selected")).toBeVisible();
    await userEvent.click(page.getByRole("button", { name: "Delete" }));
    await expect.element(dialog.getByRole("heading", { name: "Delete 2 groups?" })).toBeVisible();
    await expect.element(dialog.getByText("Global")).not.toBeInTheDocument();
    await userEvent.click(dialog.getByRole("button", { name: "Delete" }));

    await expect.element(page.getByText("1 deleted, 1 failed.")).toBeVisible();
    await expect.element(page.getByText(/Customer support.*not allowed or no longer available/)).toBeVisible();
    await userEvent.click(page.getByRole("button", { name: "Close" }));
    await expect.element(page.getByText("1 selected")).toBeVisible();
    expect(remove.mock.calls.map(([{ id }]) => id)).toEqual(["engineering", "support"]);
  },
);

test.each(["groups", "roles"] as const)("deleted %s leave the list", { meta: groupMeta }, async (kind) => {
  let stored = rows;

  const service = {
    list: async () => ok(stored),
    delete: async ({ id }: { id: string }) => {
      stored = stored.filter((item) => item.id !== id);

      return ok({});
    },
  };

  open(<AccessResourceList kind={kind} />, service, { roles: service });
  await userEvent.click(page.getByRole("checkbox", { name: "Select Engineering" }));
  await userEvent.click(page.getByRole("button", { name: "Delete" }));
  await userEvent.click(page.getByRole("alertdialog").getByRole("button", { name: "Delete" }));
  await expect.element(page.getByText("1 deleted, 0 failed.")).toBeVisible();
  await userEvent.click(page.getByRole("button", { name: "Close" }));

  await expect.element(page.getByRole("link", { name: "Engineering" })).not.toBeInTheDocument();
  await expect.element(page.getByRole("link", { name: "Customer support" })).toBeVisible();
});

test(
  "a Role shows its Statements with their effect, and an installed one cannot be edited",
  { meta: { ...detailMeta, testcase: ["ACCESS-TC-0055:8m3zVlva"] } },
  async () => {
    open(
      <AccessResourceDetail kind="roles" id="administrator" />,
      {},
      { roles: { get: async () => ok(administrator) } },
    );

    await expect.element(page.getByRole("heading", { name: "Administrator", level: 1 })).toBeVisible();
    await expect.element(page.getByText("ticket_delete_deny")).toBeVisible();
    await expect.element(page.getByText("Prevents deletion.")).toBeVisible();
    await expect.element(page.getByText("Deny", { exact: true })).toBeVisible();
    await expect.element(page.getByText(/It can be assigned, but not changed or deleted/)).toBeVisible();
    await expect.element(page.getByRole("link", { name: "Edit" })).not.toBeInTheDocument();
  },
);

test(
  "a Group that is missing or not allowed reads the same",
  { meta: { ...detailMeta, testcase: ["PEOPLE-TC-0048:QXI1tYs6"] } },
  async () => {
    const get = vi.fn(async () => refused(403));
    open(<AccessResourceDetail kind="groups" id="engineering" />, { get });

    await expect.element(page.getByText("This group is not available")).toBeVisible();
    cleanup();
    open(<AccessResourceDetail kind="groups" id="engineering" />, { get: async () => refused(404) });

    await expect.element(page.getByText("This group is not available")).toBeVisible();
  },
);

test("saving lists every change first and sends only those", { meta: detailMeta }, async () => {
  const update = vi.fn(async () => ok({}));
  open(<EditAccessResource kind="groups" id="engineering" />, { get: async () => ok(engineering), update });

  await expect.element(page.getByLabelText("Code")).toHaveAttribute("readonly");
  await userEvent.fill(page.getByLabelText(/^Name/), "Platform");
  await userEvent.click(page.getByRole("button", { name: "Remove Customer support" }));
  await userEvent.click(page.getByRole("button", { name: "Save changes" }));

  const dialog = page.getByRole("dialog");
  await expect.element(dialog.getByText("Platform")).toBeVisible();
  await expect.element(dialog.getByText("Customer support")).toBeVisible();
  // Reviewer came only through Customer support.
  await expect.element(dialog.getByText("Reviewer")).toBeVisible();
  expect(update).not.toHaveBeenCalled();
  await userEvent.click(dialog.getByRole("button", { name: "Confirm and save" }));

  await vi.waitFor(() => expect(push).toHaveBeenCalledWith("/team/groups/engineering"));
  expect(update).toHaveBeenCalledWith({ id: "engineering", displayName: "Platform", groupIds: [] });
});

test.each([
  [400, "it may already contain this one"],
  [403, "You are not allowed to save this. Nothing was saved."],
])(
  "a refused update keeps the form and says why (%i)",
  { meta: { ...detailMeta, testcase: ["ACCESS-TC-0039:idtMlFUV", "PEOPLE-TC-0048:QXI1tYs6"] } },
  async (status, message) => {
    open(<EditAccessResource kind="groups" id="engineering" />, {
      get: async () => ok(engineering),
      update: async () => refused(status),
    });

    await userEvent.fill(page.getByLabelText(/^Name/), "Platform");
    await userEvent.click(page.getByRole("button", { name: "Save changes" }));
    await userEvent.click(page.getByRole("button", { name: "Confirm and save" }));

    await expect.element(page.getByRole("alert")).toHaveTextContent(message);
    await expect.element(page.getByLabelText(/^Name/)).toHaveValue("Platform");
    expect(push).not.toHaveBeenCalled();
  },
);

test(
  "adding needs a name and a code, and a taken code keeps what was entered",
  { meta: { ...detailMeta, testcase: ["ACCESS-TC-0040:4LFKme9D"] } },
  async () => {
    const create = vi.fn(async (): Promise<unknown> => refused(409));
    open(<CreateAccessResource kind="roles" />, {}, { roles: { create } });
    const submit = page.getByRole("button", { name: "Add role", exact: true });

    await userEvent.fill(page.getByLabelText(/^Name/), "Tester");
    await expect.element(submit).toBeDisabled();
    await userEvent.fill(page.getByLabelText(/^Code/), "tester");
    await userEvent.click(submit);

    await expect.element(page.getByText("That code is already in use by another role.")).toBeVisible();
    await expect.element(page.getByLabelText(/^Name/)).toHaveValue("Tester");
    create.mockResolvedValue(refused(403));
    await userEvent.click(submit);
    await expect.element(page.getByText("You are not allowed to save this. Nothing was saved.")).toBeVisible();
    create.mockResolvedValue(ok({ id: "tester" }));
    await userEvent.click(submit);

    await vi.waitFor(() => expect(push).toHaveBeenCalledWith("/access/roles"));
    expect(create).toHaveBeenLastCalledWith({ code: "tester", displayName: "Tester" });
  },
);
