import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { FeatureTestProvider } from "#/test/FeatureTestProvider.tsx";
import { settingsIn } from "#/test/time-zones.ts";
import { Tickets } from "./Tickets.tsx";
import { Browsers, Features } from "../../../../../../test/tags";

// next/link reads build-time variables that only the Next.js compiler replaces.
vi.hoisted(() => Object.assign(globalThis, { process: { env: {} } }));

// The analysis of an expression needs a language server, so this editor takes every text as valid.
vi.mock("#/features/shared/list/ExpressionFilterField.tsx", () => ({
  expressionFilter: () => ({
    useEditor: ({ value, onChange }: { value: string; onChange: (value: string) => void }) => ({
      valid: true,
      reset: () => {},
      node: <input aria-label="Filter expression" value={value} onChange={(event) => onChange(event.target.value)} />,
    }),
  }),
}));

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const titles = ["VPN is down", "Printer is empty"];
type Input = { search?: string; expression?: string };

function firstPage(input: Input) {
  const data = titles
    .filter((title) => input.expression !== "false" && title.includes(input.search ?? ""))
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
function open(respond?: (input: Input) => Promise<unknown> | undefined) {
  const sdk = {
    tickets: { list: (input: Input) => respond?.(input) ?? Promise.resolve(firstPage(input)) },
    ticketTypes: { list: success([]) },
    accountSettings: { get: success(settingsIn("UTC")) },
    language: { schema: success({ revision: "1", fields: [] }) },
  };

  render(
    <FeatureTestProvider sdk={sdk}>
      <Tickets userId="ada" />
    </FeatureTestProvider>,
  );
}

const ticket = (title: string, options?: { exact: boolean }) => page.getByRole("link", { name: title, ...options });
const search = page.getByLabelText("Search by title");
const apply = page.getByRole("button", { name: "Apply filters" });

async function filterBy(name: string, title: string) {
  await userEvent.click(page.getByRole("button", { name }));
  await userEvent.fill(search, title);
  await userEvent.click(apply);
}

const pending = { meta: { requirement: ["TICKET-UI-0001"], testcase: ["TICKET-SCREENS-TC-0004:fXk41hqn"] } };

test(
  "a pending filter keeps the applied results and cannot be submitted again",
  { ...pending, tags: [Features.Search, Features.Tickets, Browsers.Fine] },
  async () => {
    const release = Promise.withResolvers<void>();
    open((input) => (input.search === "VPN" ? release.promise.then(() => firstPage(input)) : undefined));
    await expect.element(ticket("Printer is empty")).toBeVisible();

    await filterBy("Filter", "VPN");

    await expect.element(search).toBeDisabled();
    await expect.element(apply).toBeDisabled();
    await expect.element(ticket("VPN is down")).toBeVisible();
    await expect.element(ticket("Printer is empty")).toBeVisible();

    release.resolve();

    await expect.element(ticket("Printer is empty", { exact: false })).not.toBeInTheDocument();
    await expect.element(ticket("VPN is down")).toBeVisible();

    await filterBy("Filter (1)", "Printer");

    await expect.element(ticket("Printer is empty")).toBeVisible();
    await expect.element(ticket("VPN is down", { exact: false })).not.toBeInTheDocument();
    await expect.element(page.getByText("Showing 1–1 of 1 tickets")).toBeVisible();
    await userEvent.click(page.getByRole("button", { name: "Filter (1)" }));
    await expect.element(search).toHaveValue("Printer");
  },
);

const clearing = { meta: { requirement: ["TICKET-UI-0001"], testcase: ["TICKET-SCREENS-TC-0174:5rRIVCm7"] } };

test.each([
  { kind: "a title", enter: () => userEvent.fill(search, "No such ticket") },
  {
    kind: "an expression",
    enter: async () => {
      await userEvent.click(page.getByRole("tab", { name: "Expression" }));
      await userEvent.fill(page.getByLabelText("Filter expression"), "false");
    },
  },
])(
  "a filter by $kind that could not be cleared stays applied until clearing succeeds",
  { ...clearing, tags: [Features.Search, Features.Tickets, Browsers.Fine] },
  async ({ enter }) => {
    let offline = false;

    open((input) =>
      offline && !input.search && !input.expression ? Promise.reject(new Error("Failed to fetch")) : undefined,
    );

    await expect.element(ticket("VPN is down")).toBeVisible();
    await userEvent.click(page.getByRole("button", { name: "Filter" }));
    await enter();
    await userEvent.click(apply);
    const empty = page.getByText("No tickets found");
    const failure = page.getByText("Unable to clear filters");
    const clear = page.getByRole("button", { name: "Clear filters" });
    await expect.element(empty).toBeVisible();

    offline = true;
    await userEvent.click(clear);

    await expect.element(failure).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Filter (1)" })).toBeVisible();
    await expect.element(empty).toBeVisible();

    offline = false;
    await userEvent.click(clear);

    await expect.element(ticket("VPN is down")).toBeVisible();
    await expect.element(ticket("Printer is empty")).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Filter" })).toBeVisible();
    await expect.element(failure).not.toBeInTheDocument();
  },
);

/** The open panel hides the table from assistive technology. */
const header = () => document.querySelector("thead")?.textContent;

async function openColumns() {
  await expect.element(ticket("VPN is down")).toBeVisible();
  await userEvent.click(page.getByRole("button", { name: "Columns" }));
}

test(
  "the chosen columns are still chosen at the next visit, until they are reset",
  { tags: [Features.Search, Features.Tickets, Browsers.Fine], meta: { requirement: ["TICKET-UI-0001"] } },
  async () => {
    const status = page.getByRole("checkbox", { name: "Status" });
    open();
    await openColumns();
    await expect.element(status).toBeChecked();
    await expect.poll(header).toContain("Status");
    await userEvent.click(status);
    await expect.poll(header).not.toContain("Status");

    cleanup();
    open();
    await openColumns();

    await expect.element(status).not.toBeChecked();
    await expect.poll(header).not.toContain("Status");
    await userEvent.click(page.getByRole("button", { name: "Reset" }));
    await expect.element(status).toBeChecked();
    await expect.poll(header).toContain("Status");
  },
);
