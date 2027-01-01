import { cleanup, render } from "@testing-library/react";
import { useEffect, useState, type ReactNode } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { DecidedUi } from "#/test/AllowedUi.tsx";
import { FeatureTestProvider } from "#/test/FeatureTestProvider.tsx";
import { PersonDetail } from "./PersonDetail.tsx";
import { Browsers, Features } from "../../../../../test/tags";

const replace = vi.hoisted(() => {
  // next/link reads build-time variables that only the Next.js compiler replaces.
  Object.assign(globalThis, { process: { env: {} } });

  return vi.fn();
});

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

afterEach(cleanup);

const meta = { requirement: ["USER-UI-0007"] };
const ada = { id: "ada-id", username: "ada", displayName: "Ada Lovelace", status: "ACTIVE" };

const hidden = ["people.detail.fields.username", "people.detail.fields.status"];
const effectiveStatements = async () => ({ ok: true, value: { success: true, data: { statements: [] }, meta: {} } });

let revoke: () => void;

/** Decides the protected parts, and takes the permission to delete people away when `revoke` is called. */
function RevocableUi({ denied, children }: { denied: string[]; children: ReactNode }) {
  const [revoked, setRevoked] = useState(false);

  useEffect(() => {
    revoke = () => setRevoked(true);
  }, []);

  return <DecidedUi denied={revoked ? [...denied, "people.actions.delete"] : denied}>{children}</DecidedUi>;
}

/** Opens a person's page. A deletion that the fake server accepts makes the person unreadable. */
function open({
  person = ada,
  denied = [],
  failure,
  revoking = false,
  hold,
}: {
  person?: typeof ada;
  denied?: string[];
  failure?: number | "unanswered";
  revoking?: boolean;
  hold?: Promise<void>;
} = {}) {
  let deleted = false;
  let down = false;

  const get = vi.fn(async () => {
    if (down) {
      return { ok: false, status: 503 };
    }

    return deleted ? { ok: false, status: 404 } : { ok: true, value: { success: true, data: person, meta: {} } };
  });

  const remove = vi.fn(async (_input: { id: string }) => {
    if (revoking) {
      revoke();
    }

    down = failure === "unanswered" || failure === 500;
    await hold;

    if (failure === "unanswered") {
      throw new TypeError("Failed to fetch");
    }
    if (failure) {
      return { ok: false, status: failure };
    }

    deleted = true;

    return { ok: true, value: { success: true } };
  });

  render(
    <FeatureTestProvider sdk={{ users: { get, delete: remove, effectiveStatements } }}>
      <RevocableUi denied={denied}>
        <PersonDetail id={person.id} userId="grace" />
      </RevocableUi>
    </FeatureTestProvider>,
  );

  return Object.assign(remove, { get });
}

const deleteButton = (options?: { exact: boolean }) => page.getByRole("button", { name: "Delete", ...options });
const heading = (name: string) => page.getByRole("heading", { level: 1, name });

test(
  "deleting a person asks like the list does, shows the result and returns to the list",
  {
    tags: [Features.Access, Features.People, Browsers.Fine],
    meta: { ...meta, testcase: ["PEOPLE-TC-0085:63R2iLaL"] },
  },
  async () => {
    const remove = open();
    await userEvent.click(deleteButton());
    const dialog = page.getByRole("alertdialog");
    await expect.element(dialog.getByRole("heading", { name: "Delete 1 person?" })).toBeVisible();
    await expect.element(dialog.getByText("Ada Lovelace")).toBeVisible();
    expect(remove).not.toHaveBeenCalled();

    await userEvent.click(dialog.getByRole("button", { name: "Delete" }));

    await expect.element(dialog.getByText("1 deleted, 0 failed.")).toBeVisible();
    expect(replace).not.toHaveBeenCalled();
    await userEvent.click(dialog.getByRole("button", { name: "Close" }));
    await vi.waitFor(() => expect(replace).toHaveBeenCalledWith("/instance/users"));
    expect(remove.mock.calls).toEqual([[{ id: "ada-id" }]]);
  },
);

test.each([403, 500, "unanswered"] as const)(
  "a deletion that fails (%s) keeps the person's page, shows the reason and can be tried again",
  {
    tags: [Features.Access, Features.People, Browsers.Fine],
    meta: { ...meta, testcase: ["PEOPLE-TC-0092:6HQxwxKA"] },
  },
  async (failure) => {
    const remove = open({ failure });
    const dialog = page.getByRole("alertdialog");

    for (const attempt of [1, 2]) {
      await userEvent.click(deleteButton());
      await userEvent.click(dialog.getByRole("button", { name: "Delete" }));
      await expect.element(dialog.getByRole("list", { name: "Failed deletions" })).toMatchTextContent("Ada Lovelace: ");
      await userEvent.click(dialog.getByRole("button", { name: "Close" }));
      await expect.element(heading("Ada Lovelace")).toBeVisible();
      await expect.element(deleteButton()).toBeEnabled();
      expect(remove).toHaveBeenCalledTimes(attempt);
    }

    expect(replace).not.toHaveBeenCalled();
  },
);

test.each(["SUSPENDED", "DISABLED"])(
  "Delete is offered for a %s person",
  {
    tags: [Features.Access, Features.People, Browsers.Fine],
    meta: { ...meta, testcase: ["PEOPLE-TC-0085:63R2iLaL"] },
  },
  async (status) => {
    open({ person: { ...ada, status } });
    await expect.element(deleteButton()).toBeEnabled();
  },
);

test.each([
  ["their own account", { person: { ...ada, username: "grace" } }],
  ["a retained person", { person: { ...ada, status: "RETAINED" } }],
  [
    "their own account with a hidden username",
    {
      person: { ...ada, username: "grace" },
      denied: ["people.detail.fields.username", "people.detail.fields.status"],
    },
  ],
  ["a retained person with hidden fields", { person: { ...ada, status: "RETAINED" }, denied: hidden }],
])(
  "Delete is not offered for %s",
  {
    tags: [Features.Access, Features.People, Browsers.Fine],
    meta: { ...meta, testcase: ["PEOPLE-TC-0086:zvEaqPZm"] },
  },
  async (_name, options) => {
    open(options);
    await expect.element(heading("Ada Lovelace")).toBeVisible();
    await expect.element(deleteButton({ exact: false })).not.toBeInTheDocument();
  },
);

test(
  "a viewer who may not delete people is offered no Delete",
  {
    tags: [Features.Access, Features.People, Browsers.Fine],
    meta: { ...meta, testcase: ["PEOPLE-TC-0095:hjrIbJ-r"] },
  },
  async () => {
    open({ denied: ["people.actions.delete"] });
    await expect.element(heading("Ada Lovelace")).toBeVisible();
    await expect.element(deleteButton({ exact: false })).not.toBeInTheDocument();
  },
);

test.each([
  ["refused", 403, "0 deleted, 1 failed."],
  ["successful", undefined, "1 deleted, 0 failed."],
])(
  "the result of a %s deletion stays when the permission to delete is lost meanwhile",
  {
    tags: [Features.Access, Features.People, Browsers.Fine],
    meta: { ...meta, testcase: ["PEOPLE-TC-0096:TGadPN9x"] },
  },
  async (_name, failure, result) => {
    open({ revoking: true, ...(failure ? { failure } : {}) });
    await userEvent.click(deleteButton());
    const dialog = page.getByRole("alertdialog");
    await userEvent.click(dialog.getByRole("button", { name: "Delete" }));
    await expect.element(dialog.getByText(result)).toBeVisible();
    await userEvent.click(dialog.getByRole("button", { name: "Close" }));

    if (failure) {
      await expect.element(heading("Ada Lovelace")).toBeVisible();
      await expect.element(deleteButton({ exact: false })).not.toBeInTheDocument();
    } else {
      await vi.waitFor(() => expect(replace).toHaveBeenCalledWith("/instance/users"));
    }
  },
);

test(
  "a second confirmation sends nothing and the dialog cannot be left while pending",
  {
    tags: [Features.Access, Features.People, Browsers.Fine],
    meta: { ...meta, testcase: ["PEOPLE-TC-0089:3DBDZpoY"] },
  },
  async () => {
    const { promise: hold, resolve: finish } = Promise.withResolvers<void>();
    const remove = open({ hold });
    await userEvent.click(deleteButton());
    const dialog = page.getByRole("alertdialog");
    await userEvent.click(dialog.getByRole("button", { name: "Delete" }));
    await expect.element(dialog.getByRole("button", { name: "Cancel" })).toBeDisabled();
    await expect.element(dialog.getByRole("button", { name: "Deleting…" })).toBeDisabled();
    await userEvent.keyboard("{Escape}");
    await expect.element(dialog).toBeVisible();
    finish();
    await expect.element(dialog.getByText("1 deleted, 0 failed.")).toBeVisible();
    expect(remove.mock.calls).toEqual([[{ id: "ada-id" }]]);
  },
);

test(
  "the confirmation and result show nothing of a person that UI Statements hide",
  {
    tags: [Features.Access, Features.People, Browsers.Fine],
    meta: { ...meta, testcase: ["PEOPLE-TC-0094:-SySJtJ5"] },
  },
  async () => {
    open({ failure: 403, denied: ["people.detail.fields.display-name", "people.detail.fields.username"] });
    await userEvent.click(deleteButton());
    const dialog = page.getByRole("alertdialog");
    await expect.element(dialog.getByRole("list", { name: "People to delete" })).toHaveTextContent("Unknown person");
    await expect.element(dialog).not.toMatchTextContent(/Ada|ada/);
    await userEvent.click(dialog.getByRole("button", { name: "Delete" }));
    await expect.element(dialog.getByRole("list", { name: "Failed deletions" })).toMatchTextContent("Unknown person");
    await expect.element(dialog).not.toMatchTextContent(/Ada|ada/);
  },
);

test(
  "deleting a person who was deleted meanwhile reports the failure",
  {
    tags: [Features.Access, Features.People, Browsers.Fine],
    meta: { ...meta, testcase: ["PEOPLE-TC-0093:RepSlaeJ"] },
  },
  async () => {
    open({ failure: 404 });
    await userEvent.click(deleteButton());
    const dialog = page.getByRole("alertdialog");
    await userEvent.click(dialog.getByRole("button", { name: "Delete" }));
    await expect.element(dialog.getByText("0 deleted, 1 failed.")).toBeVisible();
    await expect.element(dialog.getByRole("list", { name: "Failed deletions" })).toMatchTextContent("Ada Lovelace: ");
  },
);

test(
  "Cancel and Escape send nothing, and the confirmation says what is lost",
  {
    tags: [Features.Access, Features.People, Browsers.Fine],
    meta: { ...meta, testcase: ["PEOPLE-TC-0088:ppsXcCia"] },
  },
  async () => {
    const remove = open();
    const dialog = page.getByRole("alertdialog");
    await userEvent.click(deleteButton());
    await expect.element(dialog.getByRole("list", { name: "People to delete" })).toMatchTextContent(/^Ada Lovelace$/);
    await expect.element(dialog).toMatchTextContent("They lose access immediately and cannot be restored.");
    await expect.element(dialog).toMatchTextContent("after the configured retention period");
    await userEvent.keyboard("{Escape}");
    await expect.element(dialog).not.toBeInTheDocument();
    await userEvent.click(deleteButton());
    await userEvent.click(dialog.getByRole("button", { name: "Cancel" }));
    await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(heading("Ada Lovelace")).toBeVisible();
    expect(remove).not.toHaveBeenCalled();
  },
);

test(
  "a refused deletion reads the person again",
  { tags: [Features.Access, Features.People, Browsers.Fine], meta },
  async () => {
    const remove = open({ failure: 403 });
    await userEvent.click(deleteButton());
    const dialog = page.getByRole("alertdialog");
    await userEvent.click(dialog.getByRole("button", { name: "Delete" }));
    await userEvent.click(dialog.getByRole("button", { name: "Close" }));

    await vi.waitFor(() => expect(remove.get).toHaveBeenCalledTimes(2));
  },
);

test(
  "someone who left while the deletion was sent is not taken to the list",
  { tags: [Features.Access, Features.People, Browsers.Fine], meta },
  async () => {
    const { promise: hold, resolve: finish } = Promise.withResolvers<void>();
    const remove = open({ hold });
    await userEvent.click(deleteButton());
    await userEvent.click(page.getByRole("alertdialog").getByRole("button", { name: "Delete" }));
    await vi.waitFor(() => expect(remove).toHaveBeenCalled());
    cleanup();
    finish();
    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(replace).not.toHaveBeenCalled();
  },
);
