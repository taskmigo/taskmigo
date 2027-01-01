import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { cleanup, render } from "@testing-library/react";
import { useEffect, useState, type ReactNode } from "react";
import { page, userEvent } from "vitest/browser";
import { afterEach, expect, test, vi } from "vitest";
import { AllowedUi, DecidedUi } from "#/test/AllowedUi.tsx";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { searchServer } from "#/test/search-server.ts";
import { AccessPlaceContext } from "./access-place.ts";
import { AccessResourceDetail } from "./AccessResourceDetail.tsx";
import { AccessResourceList } from "./AccessResourceList.tsx";
import { CreateAccessResource } from "./CreateAccessResource.tsx";
import { EditAccessResource } from "./EditAccessResource.tsx";
import { Browsers, Features } from "../../../../../../test/tags";

const { push, replace } = vi.hoisted(() => {
  // next/link reads build-time variables that only the Next.js compiler replaces.
  Object.assign(globalThis, { process: { env: {} } });

  return { push: vi.fn(), replace: vi.fn() };
});

vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace }) }));
vi.mock("#/internal/runtime/session/session-recovery.ts", () => ({ useSessionRecovery: () => () => false }));

afterEach(cleanup);

const deleteMeta = { requirement: ["USER-UI-0007"] };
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

const administratorOwn = { ...administrator, managed: false };

function open(children: ReactNode, groups: Record<string, unknown>, others: Record<string, unknown> = {}) {
  render(
    <IntlTestProvider>
      <AllowedUi>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <SDKProvider sdk={{ groups, ...others } as never}>
            <DialogScope>{children}</DialogScope>
          </SDKProvider>
        </QueryClientProvider>
      </AllowedUi>
    </IntlTestProvider>,
  );
}

test(
  "select all leaves out what the product installed, and a failed deletion stays selected",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { ...groupMeta, testcase: ["PEOPLE-TC-0047:ziPxMgGe"] },
  },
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
    await expect.element(dialog.getByText("Global", { exact: false })).not.toBeInTheDocument();
    await userEvent.click(dialog.getByRole("button", { name: "Delete" }));

    await expect.element(page.getByText("1 deleted, 1 failed.")).toBeVisible();
    await expect.element(page.getByText(/Customer support.*not allowed or no longer available/)).toBeVisible();
    await userEvent.click(page.getByRole("button", { name: "Close" }));
    await expect.element(page.getByText("1 selected")).toBeVisible();
    expect(remove.mock.calls.map(([{ id }]) => id)).toEqual(["engineering", "support"]);
  },
);

test.each(["groups", "roles"] as const)(
  "deleted %s leave the list",
  { tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine], meta: groupMeta },
  async (kind) => {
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

    await expect.element(page.getByRole("link", { name: "Engineering", exact: false })).not.toBeInTheDocument();
    await expect.element(page.getByRole("link", { name: "Customer support" })).toBeVisible();
  },
);

test(
  "a Role shows its Statements with their effect, and an installed one cannot be edited",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { ...detailMeta, testcase: ["ACCESS-TC-0055:8m3zVlva"] },
  },
  async () => {
    open(
      <AccessResourceDetail kind="roles" id="administrator" />,
      {},
      { roles: { get: async () => ok(administrator) } },
    );

    await expect.element(page.getByRole("heading", { name: "Administrator", level: 1 })).toBeVisible();
    await expect.element(page.getByText("ticket_delete_deny")).toBeVisible();
    await expect.element(page.getByText("Prevents deletion.")).toBeVisible();
    await expect.element(page.getByText("Deny")).toBeVisible();
    await expect.element(page.getByText(/It can be assigned, but not changed or deleted/)).toBeVisible();
    await expect.element(page.getByRole("link", { name: "Edit", exact: false })).not.toBeInTheDocument();
  },
);

test(
  "a Group that is missing or not allowed reads the same",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { ...detailMeta, testcase: ["PEOPLE-TC-0048:QXI1tYs6"] },
  },
  async () => {
    const get = vi.fn(async () => refused(403));
    open(<AccessResourceDetail kind="groups" id="engineering" />, { get });

    await expect.element(page.getByText("This group is not available")).toBeVisible();
    cleanup();
    open(<AccessResourceDetail kind="groups" id="engineering" />, { get: async () => refused(404) });

    await expect.element(page.getByText("This group is not available")).toBeVisible();
  },
);

test(
  "saving lists every change first and sends only those",
  { tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine], meta: detailMeta },
  async () => {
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

    await vi.waitFor(() => expect(push).toHaveBeenCalledWith("/instance/groups/engineering"));
    expect(update).toHaveBeenCalledWith({ id: "engineering", displayName: "Platform", groupIds: [] });
  },
);

test.each([
  [400, "it may already contain this one"],
  [403, "You are not allowed to save this. Nothing was saved."],
])(
  "a refused update keeps the form and says why (%i)",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { ...detailMeta, testcase: ["ACCESS-TC-0039:idtMlFUV", "PEOPLE-TC-0048:QXI1tYs6"] },
  },
  async (status, message) => {
    open(<EditAccessResource kind="groups" id="engineering" />, {
      get: async () => ok(engineering),
      update: async () => refused(status),
    });

    await userEvent.fill(page.getByLabelText(/^Name/), "Platform");
    await userEvent.click(page.getByRole("button", { name: "Save changes" }));
    await userEvent.click(page.getByRole("button", { name: "Confirm and save" }));

    await expect.element(page.getByRole("alert")).toMatchTextContent(message);
    await expect.element(page.getByLabelText(/^Name/)).toHaveValue("Platform");
    expect(push).not.toHaveBeenCalled();
  },
);

test(
  "adding needs a name and a code, and a taken code keeps what was entered",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { ...detailMeta, testcase: ["ACCESS-TC-0040:4LFKme9D"] },
  },
  async () => {
    const create = vi.fn(async (): Promise<unknown> => refused(409));
    open(<CreateAccessResource kind="roles" />, {}, { roles: { create } });
    const submit = page.getByRole("button", { name: "Add role" });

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

    await vi.waitFor(() => expect(push).toHaveBeenCalledWith("/instance/roles"));
    expect(create).toHaveBeenLastCalledWith({ code: "tester", displayName: "Tester" });
  },
);

test.each(["groups", "roles"] as const)(
  "%s are deleted from their own page, which then returns to the list",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { ...deleteMeta, testcase: ["PEOPLE-TC-0085:63R2iLaL"] },
  },
  async (kind) => {
    let deleted = false;

    const service = {
      get: async () => (deleted ? refused(404) : ok(kind === "groups" ? engineering : administratorOwn)),
      delete: async () => {
        deleted = true;

        return ok({});
      },
    };

    open(<AccessResourceDetail kind={kind} id="engineering" />, service, { roles: service });
    await userEvent.click(page.getByRole("button", { name: "Delete" }));
    const dialog = page.getByRole("alertdialog");
    await expect.element(dialog.getByRole("heading", { name: `Delete 1 ${kind.slice(0, -1)}?` })).toBeVisible();
    await userEvent.click(dialog.getByRole("button", { name: "Delete" }));
    await expect.element(dialog.getByText("1 deleted, 0 failed.")).toBeVisible();
    await userEvent.click(dialog.getByRole("button", { name: "Close" }));

    await vi.waitFor(() => expect(replace).toHaveBeenCalledWith(`/instance/${kind}`));
  },
);

test(
  "a refused deletion keeps the Group's page and shows the reason",
  { tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine], meta: deleteMeta },
  async () => {
    open(<AccessResourceDetail kind="groups" id="engineering" />, {
      get: async () => ok(engineering),
      delete: async () => refused(403),
    });

    await userEvent.click(page.getByRole("button", { name: "Delete" }));
    const dialog = page.getByRole("alertdialog");
    await userEvent.click(dialog.getByRole("button", { name: "Delete" }));
    await expect.element(dialog.getByText("0 deleted, 1 failed.")).toBeVisible();
    await userEvent.click(dialog.getByRole("button", { name: "Close" }));

    await expect.element(page.getByRole("heading", { level: 1, name: "Engineering" })).toBeVisible();
    expect(replace).not.toHaveBeenCalled();
  },
);

test(
  "an installed Role offers no Delete",
  { tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine], meta: deleteMeta },
  async () => {
    open(
      <AccessResourceDetail kind="roles" id="administrator" />,
      {},
      { roles: { get: async () => ok(administrator) } },
    );

    await expect.element(page.getByText("ticket_delete_deny")).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Delete" })).not.toBeInTheDocument();
  },
);

test(
  "a viewer who may not delete Groups is offered no Delete",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { ...deleteMeta, testcase: ["PEOPLE-TC-0095:hjrIbJ-r"] },
  },
  async () => {
    open(
      <DecidedUi denied={["groups.actions.delete"]}>
        <AccessResourceDetail kind="groups" id="engineering" />
      </DecidedUi>,
      { get: async () => ok(engineering) },
    );

    await expect.element(page.getByRole("link", { name: "Edit" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Delete" })).not.toBeInTheDocument();
  },
);

test(
  "an archived Organization offers no Delete",
  { tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine], meta: deleteMeta },
  async () => {
    open(
      <AccessPlaceContext value={{ organizationId: "acme", readOnly: true }}>
        <AccessResourceDetail kind="groups" id="engineering" />
      </AccessPlaceContext>,
      { get: async () => ok(engineering) },
    );

    await expect.element(page.getByRole("heading", { level: 1, name: "Engineering" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Delete" })).not.toBeInTheDocument();
  },
);

test(
  "an installed Group offers no Delete",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { ...deleteMeta, testcase: ["PEOPLE-TC-0087:7FgEunYf"] },
  },
  async () => {
    open(<AccessResourceDetail kind="groups" id="global" />, {
      get: async () => ok({ ...engineering, managed: true }),
    });

    await expect.element(page.getByRole("heading", { level: 1, name: "Engineering" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Delete" })).not.toBeInTheDocument();
  },
);

const deleteButton = (options?: { exact: boolean }) => page.getByRole("button", { name: "Delete", ...options });
const groupHeading = () => page.getByRole("heading", { level: 1, name: "Engineering" });

/** A service whose page shows one deletable record. A `failure` also stops it from being read again. */
function deletable(kind: "groups" | "roles", failure?: number | "unanswered") {
  let down = false;

  const remove = vi.fn(async () => {
    down = failure !== undefined && failure !== 403;
    if (failure === "unanswered") {
      throw new TypeError("Failed to fetch");
    }

    return failure === undefined ? ok({}) : refused(failure);
  });

  const get = async () => (down ? refused(503) : ok(kind === "groups" ? engineering : administratorOwn));

  return { get, delete: remove };
}

test.each([
  ["groups", 403],
  ["groups", 500],
  ["groups", "unanswered"],
  ["roles", 403],
  ["roles", 500],
  ["roles", "unanswered"],
] as const)(
  "a failed deletion (%s, %s) keeps the page and can be tried again",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { ...deleteMeta, testcase: ["PEOPLE-TC-0092:6HQxwxKA", "ACCESS-TC-0228:_9pRlVCC"] },
  },
  async (kind, failure) => {
    const service = deletable(kind, failure);
    open(<AccessResourceDetail kind={kind} id="engineering" />, service, { roles: service });
    const dialog = page.getByRole("alertdialog");

    for (const attempt of [1, 2]) {
      await userEvent.click(deleteButton());
      await userEvent.click(dialog.getByRole("button", { name: "Delete" }));
      await expect.element(dialog.getByText("0 deleted, 1 failed.")).toBeVisible();
      const name = kind === "groups" ? "Engineering" : "Administrator";
      await expect.element(dialog.getByRole("list", { name: "Failed deletions" })).toMatchTextContent(`${name}: `);
      await userEvent.click(dialog.getByRole("button", { name: "Close" }));
      await expect.element(deleteButton()).toBeEnabled();
      expect(service.delete).toHaveBeenCalledTimes(attempt);
    }

    expect(replace).not.toHaveBeenCalled();
  },
);

test(
  "Cancel and Escape send nothing and keep the Group's page",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { ...deleteMeta, testcase: ["PEOPLE-TC-0088:ppsXcCia"] },
  },
  async () => {
    const service = deletable("groups");
    open(<AccessResourceDetail kind="groups" id="engineering" />, service);
    const dialog = page.getByRole("alertdialog");
    await userEvent.click(deleteButton());
    await expect.element(dialog.getByRole("list", { name: "Groups to delete" })).toMatchTextContent(/^Engineering$/);
    await expect.element(dialog).toMatchTextContent("People stay, but lose the roles");
    await expect.element(dialog).toMatchTextContent("This cannot be undone.");
    await userEvent.click(dialog.getByRole("button", { name: "Cancel" }));
    await expect.element(dialog).not.toBeInTheDocument();
    await userEvent.click(deleteButton());
    await userEvent.keyboard("{Escape}");
    await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(groupHeading()).toBeVisible();
    expect(service.delete).not.toHaveBeenCalled();
  },
);

test.each(["groups", "roles"] as const)(
  "the pages of an Organization's %s offer Delete only where it is allowed",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { ...deleteMeta, testcase: ["ACCESS-TC-0230:PhxN074t"] },
  },
  async (kind) => {
    const record = kind === "groups" ? engineering : administratorOwn;

    const cases = [
      { readOnly: false, managed: false, denied: [] as string[], offered: true },
      { readOnly: false, managed: true, denied: [], offered: false },
      { readOnly: true, managed: false, denied: [], offered: false },
      { readOnly: false, managed: false, denied: [`organization-${kind}.actions.delete`], offered: false },
    ];

    for (const { readOnly, managed, denied, offered } of cases) {
      const service = { get: async () => ok({ ...record, managed }) };

      open(
        <DecidedUi denied={denied}>
          <AccessPlaceContext value={{ organizationId: "acme", readOnly }}>
            <AccessResourceDetail kind={kind} id="engineering" />
          </AccessPlaceContext>
        </DecidedUi>,
        service,
        { roles: service },
      );

      await expect.element(page.getByText(record.code).first()).toBeVisible();
      expect(deleteButton({ exact: false }).query() !== null).toBe(offered);
      cleanup();
    }
  },
);

test(
  "a Role's page offers Delete only for a Role that may be deleted",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { ...deleteMeta, testcase: ["ACCESS-TC-0226:cixuAIh9"] },
  },
  async () => {
    const cases = [
      { managed: false, denied: [] as string[], offered: true },
      { managed: true, denied: [], offered: false },
      { managed: false, denied: ["roles.actions.delete"], offered: false },
    ];

    for (const { managed, denied, offered } of cases) {
      open(
        <DecidedUi denied={denied}>
          <AccessResourceDetail kind="roles" id="administrator" />
        </DecidedUi>,
        {},
        { roles: { get: async () => ok({ ...administratorOwn, managed }) } },
      );

      await expect.element(page.getByText("ticket_delete_deny")).toBeVisible();
      expect(deleteButton({ exact: false }).query() !== null).toBe(offered);
      cleanup();
    }
  },
);

let revoke: () => void;

/** Decides the protected parts, and takes the permission to delete Groups and Roles away when `revoke` is called. */
function RevocableUi({ children }: { children: ReactNode }) {
  const [revoked, setRevoked] = useState(false);

  useEffect(() => {
    revoke = () => setRevoked(true);
  }, []);

  return <DecidedUi denied={revoked ? ["groups.actions.delete", "roles.actions.delete"] : []}>{children}</DecidedUi>;
}

test.each(["groups", "roles"] as const)(
  "the result of deleting %s stays when the deletion takes the permission away",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { ...deleteMeta, testcase: ["PEOPLE-TC-0096:TGadPN9x"] },
  },
  async (kind) => {
    const service = deletable(kind);

    service.delete.mockImplementation(async () => {
      revoke();

      return ok({});
    });

    open(
      <RevocableUi>
        <AccessResourceDetail kind={kind} id="engineering" />
      </RevocableUi>,
      service,
      { roles: service },
    );

    await userEvent.click(deleteButton());
    const dialog = page.getByRole("alertdialog");
    await userEvent.click(dialog.getByRole("button", { name: "Delete" }));
    await expect.element(dialog.getByText("1 deleted, 0 failed.")).toBeVisible();
    await userEvent.click(dialog.getByRole("button", { name: "Close" }));

    await vi.waitFor(() => expect(replace).toHaveBeenCalled());
  },
);

test(
  "deleting a Group that was deleted meanwhile reports the failure",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { ...deleteMeta, testcase: ["PEOPLE-TC-0093:RepSlaeJ"] },
  },
  async () => {
    open(<AccessResourceDetail kind="groups" id="engineering" />, {
      get: async () => ok(engineering),
      delete: async () => refused(404),
    });

    await userEvent.click(deleteButton());
    const dialog = page.getByRole("alertdialog");
    await userEvent.click(dialog.getByRole("button", { name: "Delete" }));
    await expect.element(dialog.getByText("0 deleted, 1 failed.")).toBeVisible();
    await expect.element(dialog.getByRole("list", { name: "Failed deletions" })).toMatchTextContent("Engineering: ");
  },
);

const statement = (code: string) => ({ id: code, code, description: "", effect: "ALLOW" });

test(
  "choices of several pages and searches arrive in the Role form, each once",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-UI-0002", "USER-UI-0001"], testcase: ["ACCESS-TC-0249:xfcYhq2j"] },
  },
  async () => {
    const codes = Array.from({ length: 18 }, (_, index) => "rule_" + String(index).padStart(2, "0"));
    const stored = [...codes, "group_read", "ticket_read"].map((code) => statement(code));
    const role = { ...administratorOwn, statements: { assigned: [statement("ticket_read")], inherited: [] } };

    open(
      <EditAccessResource kind="roles" id="administrator" />,
      {},
      {
        roles: { get: async () => ok(role) },
        statements: searchServer(stored, ({ code }) => code),
      },
    );

    await userEvent.click(page.getByRole("button", { name: "Add statements" }));
    const picker = page.getByRole("dialog");
    const search = picker.getByRole("searchbox");

    const choice = (code: string, options?: { exact: boolean }) =>
      picker.getByRole("checkbox", { name: new RegExp(code), ...options });

    await userEvent.click(choice("rule_01"));
    await userEvent.click(picker.getByRole("button", { name: "Go to next page" }));
    await userEvent.click(choice("rule_12"));
    await userEvent.fill(search, "group");
    await expect.element(choice("rule_12", { exact: false })).not.toBeInTheDocument();
    await userEvent.click(choice("group_read"));
    await userEvent.click(choice("group_read"));
    await expect.element(picker.getByText("3 selected")).toBeVisible();
    await userEvent.click(choice("group_read"));
    await userEvent.fill(search, "zzz");
    await expect.element(picker.getByText("No statements found.")).toBeVisible();
    await expect.element(picker.getByText("4 selected")).toBeVisible();
    await userEvent.fill(search, "");
    await expect.element(choice("rule_01")).toBeChecked();
    await userEvent.click(picker.getByRole("button", { name: "Done" }));

    await expect.element(picker).not.toBeInTheDocument();
    const listed = page.getByText(/^(rule_\d+|group_read|ticket_read)$/).elements();
    expect(listed.map(({ textContent }) => textContent)).toEqual(["ticket_read", "rule_01", "rule_12", "group_read"]);
  },
);

test(
  "the edit page of a Group offers neither the Group itself nor one that already contains it",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["GROUP-UI-0002"], testcase: ["GROUPS-TC-0002:fPfIsry4"] },
  },
  async () => {
    const inside = { ...entry("engineering", "Engineering"), children: [] };
    const platform = { ...entry("platform", "Platform"), children: [inside] };
    const company = { ...entry("company", "Company"), children: [platform] };
    const design = { ...entry("design", "Design"), children: [] };

    open(<EditAccessResource kind="groups" id="engineering" />, {
      get: async () => ok(engineering),
      list: async () => ok([inside, platform, company, design]),
    });

    await userEvent.click(page.getByRole("button", { name: "Add child groups" }));
    const picker = page.getByRole("dialog");

    await expect.element(picker.getByRole("checkbox", { name: /Design/ })).toBeEnabled();
    await expect.element(picker.getByRole("checkbox", { name: /Engineering/ })).toBeDisabled();
    await expect.element(picker.getByRole("checkbox", { name: /Platform/ })).toBeDisabled();
    await expect.element(picker.getByRole("checkbox", { name: /Company/ })).toBeDisabled();
  },
);
