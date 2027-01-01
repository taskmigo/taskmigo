import { useDialogs } from "@taskmigo/ui/Dialogs";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { FeatureTestProvider } from "#/test/FeatureTestProvider.tsx";
import { animationsEnd, searchServer, typeQuickly } from "#/test/search-server.ts";
import "#/test/application-styles.ts";
import { TicketPicker } from "./TicketPicker.tsx";
import { Browsers, Features } from "../../../../../../test/tags";

beforeEach(async () => page.viewport(1024, 768));
afterEach(cleanup);

const requirement = ["AUTHORIZATION-UI-0003"];

const tickets = Array.from({ length: 12 }, (_, index) => ({
  id: "t-" + index,
  title: index === 11 ? "VPN is down" : "Printer jam " + index,
  status: "Open",
}));

const dialog = page.getByRole("dialog");
const field = dialog.getByRole("searchbox", { name: "Search by title" });

const ticket = (title: string, options?: { exact: boolean }) =>
  dialog.getByRole("button", { name: new RegExp(title), ...options });

const search = (value: string) => fireEvent.change(field.element(), { target: { value } });

function Opener({ onPick }: { onPick: (id: string) => Promise<boolean> }) {
  const { open } = useDialogs();

  return (
    <button type="button" onClick={() => void open(TicketPicker, { organizationId: "acme", onPick })}>
      Pick
    </button>
  );
}

async function open(onPick = async () => true) {
  const server = searchServer(tickets, ({ title }) => title);

  render(
    <FeatureTestProvider sdk={{ tickets: server }}>
      <Opener onPick={onPick} />
    </FeatureTestProvider>,
  );

  await userEvent.click(page.getByRole("button", { name: "Pick" }));
  await expect.element(ticket("Printer jam 0")).toBeVisible();

  return server;
}

test(
  "[#807] Tickets are searched once for quickly typed text, only the latest counts, and a failure can be repeated",
  {
    tags: [Features.Access, Features.People, Features.Tickets, Browsers.Fine],
    meta: { requirement, testcase: ["ACCESS-TC-0256:tL2vRrXK"] },
  },
  async () => {
    const server = await open();
    server.list.mockClear();
    typeQuickly(field.element(), "VPN");
    await expect.element(ticket("Printer jam 0", { exact: false })).not.toBeInTheDocument();
    await expect.element(ticket("VPN is down")).toBeVisible();
    expect(server.asked()).toEqual([["VPN", 1]]);

    const held = server.hold();
    search("Printer");
    await vi.waitFor(() => expect(server.asked().at(-1)).toEqual(["Printer", 1]));
    held.resume();
    search("jam 3");
    await expect.element(ticket("Printer jam 3")).toBeVisible();
    held.answer();
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(dialog.getByRole("listitem").elements()).toHaveLength(1);

    server.failing = true;
    search("VPN");
    await expect.element(dialog.getByRole("alert")).toBeVisible();
    await expect.element(dialog.getByText("No Tickets found.", { exact: false })).not.toBeInTheDocument();
    server.failing = false;
    await userEvent.click(dialog.getByRole("button", { name: "Try again" }));
    await expect.element(ticket("VPN is down")).toBeVisible();
    await expect.element(dialog.getByRole("alert")).not.toBeInTheDocument();
  },
);

test(
  "[#807] a new search replaces the failure of the Ticket picked before",
  { tags: [Features.Access, Features.People, Features.Tickets, Browsers.Fine], meta: { requirement } },
  async () => {
    const server = await open(async () => {
      throw new Error("The Ticket could not be read");
    });

    await page.viewport(1024, 500);
    await userEvent.click(ticket("Printer jam 9"));
    await expect.element(dialog.getByRole("alert")).toBeInViewport();
    await expect.element(ticket("Printer jam 0")).toBeVisible();

    search("zzz");
    await expect.element(dialog.getByText("No Tickets found.")).toBeVisible();
    await expect.element(dialog.getByRole("alert")).not.toBeInTheDocument();
    server.failing = true;
    search("VPN");
    await expect.element(dialog.getByRole("button", { name: "Try again" })).toBeVisible();
  },
);

async function expectSearchInPlace(width: number, height: number) {
  await page.viewport(width, height);
  const server = await open();
  await animationsEnd();

  const places = () =>
    [dialog, field].map((part) => {
      const { x, y, width: wide, height: high } = part.element().getBoundingClientRect();

      return [x, y, wide, high].map((value) => Math.round(value));
    });

  const before = places();
  expect(before[0]?.[1]).toBeGreaterThanOrEqual(0);

  const last = ticket("Printer jam 9").element();
  last.scrollIntoView({ block: "nearest" });
  expect(places()).toEqual(before);
  expect(last.getBoundingClientRect().bottom).toBeLessThanOrEqual(height);

  const held = server.hold();
  search("zzz");
  expect(places()).toEqual(before);
  held.answer();
  await expect.element(dialog.getByText("No Tickets found.")).toBeVisible();
  expect(places()).toEqual(before);
  server.failing = true;
  search("VPN");
  await expect.element(dialog.getByRole("alert")).toBeVisible();
  expect(places()).toEqual(before);
}

const searchInPlace = "[#807] the Ticket search stays in place at %i x %i, and only its results scroll";

test.each([[1024, 500]])(
  searchInPlace,
  {
    tags: [Features.Access, Features.People, Features.Tickets, Browsers.Fine],
    meta: { requirement, testcase: ["ACCESS-TC-0257:0l2c94Ee"] },
  },
  expectSearchInPlace,
);

test.each([[390, 500]])(
  searchInPlace,
  {
    tags: [Features.Access, Features.People, Features.Tickets, Browsers.Touch],
    meta: { requirement, testcase: ["ACCESS-ASSIGNMENT-TC-0003:-nHqHVmq"] },
  },
  expectSearchInPlace,
);
