import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { AllowedUi } from "#/test/AllowedUi.tsx";
import { FeatureTestProvider } from "#/test/FeatureTestProvider.tsx";
import { PeopleList } from "./PeopleList.tsx";
import { Browsers, Features } from "../../../../../test/tags";

// next/link reads build-time variables that only the Next.js compiler replaces.
vi.hoisted(() => Object.assign(globalThis, { process: { env: {} } }));

afterEach(cleanup);

const person = (id: string, displayName: string, status = "ACTIVE") => ({ id, username: id, displayName, status });
const schema = async () => ({ ok: true, value: { success: true, data: { revision: "1", fields: [] }, meta: {} } });

type Input = { basic?: { username?: string } };

/** Opens the list of a fake server that retains whom it is told to delete. */
function open() {
  const people = [
    person("ada", "Ada Lovelace"),
    person("alan", "Alan Turing"),
    person("dennis", "Dennis Ritchie", "RETAINED"),
  ];

  const list = async ({ basic }: Input) => {
    const data = people.filter((item) => item.username.includes(basic?.username ?? "")).map((item) => ({ ...item }));
    const offset = { currentPage: 1, pageSize: 20, totalItems: data.length, totalPages: 1 };

    return { ok: true, value: { success: true, data, meta: { pagination: { offset } } } };
  };

  const remove = vi.fn(async ({ id }: { id: string }) => {
    people.find((item) => item.id === id)!.status = "RETAINED";

    return { ok: true, value: { success: true } };
  });

  render(
    <FeatureTestProvider sdk={{ users: { list, delete: remove }, language: { schema } }}>
      <AllowedUi>
        <PeopleList userId="grace" />
      </AllowedUi>
    </FeatureTestProvider>,
  );

  return remove;
}

const button = (name: string) => page.getByRole("button", { name });
const select = (name: string) => page.getByRole("checkbox", { name: `Select ${name}` });

test(
  "deleted people stay in the list as retained and can no longer be selected",
  { tags: [Features.People, Browsers.Fine], meta: { requirement: ["USER-UI-0001", "USER-UI-0002"] } },
  async () => {
    const remove = open();
    await expect.element(select("Dennis Ritchie")).toBeDisabled();
    await userEvent.click(select("Ada Lovelace"));
    await userEvent.click(select("Alan Turing"));
    await expect.element(page.getByText("2 selected")).toBeVisible();
    await userEvent.click(button("Delete"));
    const dialog = page.getByRole("alertdialog");
    await expect.element(dialog.getByRole("heading", { name: "Delete 2 people?" })).toBeVisible();
    expect(remove).not.toHaveBeenCalled();

    await userEvent.click(dialog.getByRole("button", { name: "Delete" }));

    await expect.element(dialog.getByText("2 deleted, 0 failed.")).toBeVisible();
    await userEvent.click(dialog.getByRole("button", { name: "Close" }));
    await expect.element(select("Ada Lovelace")).toBeDisabled();
    await expect.element(select("Alan Turing")).toBeDisabled();
    await expect.element(page.getByText("0 selected")).toBeVisible();
    expect(remove.mock.calls).toEqual([[{ id: "ada" }], [{ id: "alan" }]]);
  },
);

test(
  "a filter without a match offers to clear it",
  { tags: [Features.People, Browsers.Fine], meta: { requirement: ["USER-UI-0001"] } },
  async () => {
    open();
    await expect.element(select("Ada Lovelace")).toBeVisible();
    await userEvent.click(button("Filter"));
    await userEvent.fill(page.getByLabelText("Username"), "nobody");
    await userEvent.click(button("Apply filters"));
    await expect.element(page.getByText("No people match this filter.")).toBeVisible();

    await userEvent.click(button("Clear filters"));

    await expect.element(select("Ada Lovelace")).toBeVisible();
    await expect.element(button("Filter")).toBeVisible();
  },
);
