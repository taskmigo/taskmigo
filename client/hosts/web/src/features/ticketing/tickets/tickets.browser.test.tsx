import { render } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { FeatureTestProvider } from "#/test/FeatureTestProvider.tsx";
import { Tickets } from "./Tickets.tsx";

// next/link reads build-time variables that only the Next.js compiler replaces.
vi.hoisted(() => Object.assign(globalThis, { process: { env: {} } }));

const titles = ["VPN is down", "Printer is empty"];
type Input = { search?: string };

function firstPage(input: Input) {
  const data = titles
    .filter((title) => title.includes(input.search ?? ""))
    .map((title) => ({
      id: title,
      title,
      status: "Open",
      ticketTypeId: "incident",
      updatedAt: "2026-12-24T09:30:00Z",
    }));

  const offset = { currentPage: 1, pageSize: 20, totalItems: data.length, totalPages: 1 };

  return { ok: true, value: { success: true, data, meta: { pagination: { offset } } } };
}

const success = (data: unknown) => async () => ({ ok: true, value: { success: true, data, meta: {} } });

/** Opens the list; `respond` may replace the answer of the fake server to one request. */
function open(respond: (input: Input) => Promise<unknown> | undefined) {
  const sdk = {
    tickets: { list: (input: Input) => respond(input) ?? Promise.resolve(firstPage(input)) },
    ticketTypes: { list: success([]) },
    language: { schema: success({ revision: "1", fields: [] }) },
  };

  render(
    <FeatureTestProvider sdk={sdk}>
      <Tickets userId="ada" />
    </FeatureTestProvider>,
  );
}

const ticket = (title: string) => page.getByRole("link", { name: title, exact: true });
const search = page.getByLabelText("Search by title");
const apply = page.getByRole("button", { name: "Apply filters" });

async function filterBy(name: string, title: string) {
  await userEvent.click(page.getByRole("button", { name, exact: true }));
  await userEvent.fill(search, title);
  await userEvent.click(apply);
}

const meta = { requirement: ["TICKET-UI-0001"] };

test("a pending filter keeps the applied results and cannot be submitted again", { meta }, async () => {
  const release = Promise.withResolvers<void>();
  open((input) => (input.search === "VPN" ? release.promise.then(() => firstPage(input)) : undefined));
  await expect.element(ticket("Printer is empty")).toBeVisible();

  await filterBy("Filter", "VPN");

  await expect.element(search).toBeDisabled();
  await expect.element(apply).toBeDisabled();
  await expect.element(ticket("VPN is down")).toBeVisible();
  await expect.element(ticket("Printer is empty")).toBeVisible();

  release.resolve();

  await expect.element(ticket("Printer is empty")).not.toBeInTheDocument();
  await expect.element(ticket("VPN is down")).toBeVisible();

  await filterBy("Filter (1)", "Printer");

  await expect.element(ticket("Printer is empty")).toBeVisible();
  await expect.element(ticket("VPN is down")).not.toBeInTheDocument();
  await expect.element(page.getByText("Showing 1–1 of 1 tickets", { exact: true })).toBeVisible();
  await userEvent.click(page.getByRole("button", { name: "Filter (1)", exact: true }));
  await expect.element(search).toHaveValue("Printer");
});

test("filters that could not be cleared stay applied until clearing succeeds", { meta }, async () => {
  let offline = false;
  open((input) => (offline && !input.search ? Promise.reject(new Error("Failed to fetch")) : undefined));
  await expect.element(ticket("VPN is down")).toBeVisible();
  await filterBy("Filter", "No such ticket");
  const empty = page.getByText("No tickets found", { exact: true });
  const failure = page.getByText("Unable to clear filters", { exact: true });
  const clear = page.getByRole("button", { name: "Clear filters", exact: true });
  await expect.element(empty).toBeVisible();

  offline = true;
  await userEvent.click(clear);

  await expect.element(failure).toBeVisible();
  await expect.element(page.getByRole("button", { name: "Filter (1)", exact: true })).toBeVisible();
  await expect.element(empty).toBeVisible();

  offline = false;
  await userEvent.click(clear);

  await expect.element(ticket("VPN is down")).toBeVisible();
  await expect.element(page.getByRole("button", { name: "Filter", exact: true })).toBeVisible();
  await expect.element(failure).not.toBeInTheDocument();
});
