import { QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope, useDialogs } from "@taskmigo/ui/Dialogs";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { animationsEnd, searchServer, typeQuickly } from "#/test/search-server.ts";
import english from "../../../messages/en.json";
import japanese from "../../../messages/ja.json";
import vietnamese from "../../../messages/vi.json";
import "#/test/application-styles.ts";
import { AssignmentPicker, type Choice } from "./AssignmentPicker.tsx";
import { Browsers, Features } from "../../../../../test/tags";

const messages = { en: english, ja: japanese, vi: vietnamese };

type PickerProperties = Omit<Parameters<typeof AssignmentPicker>[0], "dialog">;

beforeEach(async () => page.viewport(1024, 768));
afterEach(cleanup);

function item(index: number, code: string) {
  return { id: "id-" + index, code, username: code, displayName: code, description: "Rule " + index, effect: "ALLOW" };
}

/** 25 entries on 3 pages: 12 match "org", which makes 2 pages, one matches "group" and none matches "zzz". */
const catalog = Array.from({ length: 25 }, (_, index) => {
  if (index === 12) {
    return item(index, "group_read");
  }

  return item(index, (index < 12 ? "organization_rule_" : "ticket_rule_") + index);
});

const group = (index: number, children: object[] = []) => ({ id: "id-" + index, code: "group_" + index, children });
/** A code of 80 characters. */
const longCode = (index: number) => `organization_administrator_access_statement_${index}_`.padEnd(80, "x");
const codeOf = ({ code }: { code: string }) => code;
const statements = (items = catalog) => searchServer(items, codeOf);
const chosen = (index: number): Choice => ({ id: "id-" + index, code: "code_" + index, displayName: "code_" + index });

function Opener({ onPicked, ...properties }: PickerProperties & { onPicked: (choices: Choice[] | undefined) => void }) {
  const { open } = useDialogs();
  const pick = async () => onPicked(await open(AssignmentPicker, properties));

  return (
    <button type="button" onClick={() => void pick()}>
      Pick
    </button>
  );
}

function queryClient(onError?: (error: unknown) => void) {
  return new QueryClient({
    queryCache: new QueryCache(onError && { onError }),
    defaultOptions: { queries: { retry: false } },
  });
}

const dialog = page.getByRole("dialog");
const field = dialog.getByRole("searchbox");
const status = dialog.getByRole("status").last();
const next = page.getByRole("button", { name: "Go to next page" });
const previous = page.getByRole("button", { name: "Go to previous page" });
const entry = (code: string) => dialog.getByRole("listitem").filter({ hasText: code });
const search = (text: string) => fireEvent.change(field.element(), { target: { value: text } });
const later = async () => new Promise((resolve) => setTimeout(resolve, 400));

/** Opens the picker and waits for its first answer, unless the server keeps it back. */
async function open(
  server: { list: unknown },
  { locale = "en", ...properties }: Partial<PickerProperties> & { locale?: keyof typeof messages } = {},
) {
  const picked = vi.fn();
  const onError = vi.fn();
  const { list } = server;
  const sdk = { groups: { list }, roles: { list }, statements: { list }, users: { list } } as never;

  const view = render(
    <NextIntlClientProvider locale={locale} messages={messages[locale]}>
      <QueryClientProvider client={queryClient(onError)}>
        <SDKProvider sdk={sdk}>
          <DialogScope>
            <Opener kind="statements" selected={[]} {...properties} onPicked={picked} />
          </DialogScope>
        </SDKProvider>
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );

  await userEvent.click(page.getByRole("button", { name: "Pick" }));
  await expect.element(field).toBeVisible();

  return { picked, onError, view };
}

const done = async () => userEvent.click(dialog.getByRole("button", { name: "Done" }));
const ids = (picked: ReturnType<typeof vi.fn>) => picked.mock.lastCall?.[0]?.map(({ id }: Choice) => id);

test(
  "a Group cannot be put inside itself or a Group it is already in",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["GROUP-UI-0002"] },
  },
  async () => {
    // Group 3 already contains Group 2, which contains Group 1.
    const groups = [group(0), group(1), group(2, [group(1)]), group(3, [group(2, [group(1)])])];
    await open(searchServer(groups, codeOf), { kind: "groups", excludeId: "id-1" });

    await expect.element(page.getByRole("checkbox", { name: /group_0/ })).toBeEnabled();
    await expect.element(page.getByRole("checkbox", { name: /group_1/ })).toBeDisabled();
    await expect.element(page.getByRole("checkbox", { name: /group_3/ })).toBeDisabled();
  },
);

describe("[#807] requests", { tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine] }, () => {
  test.each(["groups", "roles", "statements", "people"] as const)(
    "[#807] typing quickly in the picker of %s asks once, for the last text and its first page",
    { meta: { requirement: ["AUTHORIZATION-UI-0002", "USER-UI-0001"], testcase: ["ACCESS-TC-0231:SdW3_fql"] } },
    async (kind) => {
      const server = statements();
      await open(server, { kind });
      await userEvent.click(next);
      await expect.element(status).toHaveTextContent("Page 2 of 3");
      server.list.mockClear();

      typeQuickly(field.element(), "organization");

      await expect.element(status).toHaveTextContent("Page 1 of 2");
      await expect.element(entry("organization_rule_0")).toBeVisible();
      expect(server.asked()).toEqual([["organization", 1]]);
    },
  );

  test(
    "[#807] clearing the search asks at once",
    {
      meta: { requirement: ["AUTHORIZATION-UI-0002"], testcase: ["ACCESS-TC-0232:7ZAH3OhB"] },
    },
    async () => {
      const server = statements();
      await open(server);
      typeQuickly(field.element(), "group");
      await expect.element(entry("organization_rule_0")).not.toBeInTheDocument();
      server.list.mockClear();

      search("");

      expect(server.asked()).toEqual([["", 1]]);
      await expect.element(status).toHaveTextContent("Page 1 of 3");
    },
  );

  test(
    "[#807] another page of a search and trying it again are asked at once",
    { meta: { requirement: ["AUTHORIZATION-UI-0002"], testcase: ["ACCESS-TC-0260:-sXP_3dl"] } },
    async () => {
      const server = statements();
      await open(server);
      search("org");
      await expect.element(status).toHaveTextContent("Page 1 of 2");
      server.list.mockClear();
      server.failing = true;

      fireEvent.click(next.element());

      expect(server.asked()).toEqual([["org", 2]]);

      const again = dialog.getByRole("button", { name: "Try again" });
      await expect.element(again).toBeVisible();
      server.failing = false;

      fireEvent.click(again.element());

      expect(server.asked()).toEqual([
        ["org", 2],
        ["org", 2],
      ]);

      await expect.element(status).toHaveTextContent("Page 2 of 2");
    },
  );

  test.each([
    ["search", "group", "success"],
    ["search", "group", "failure"],
    ["search", "", "success"],
    ["page", "group", "success"],
    ["page", "previous", "success"],
  ])(
    "[#807] a late answer to an earlier %s is dropped after %j (%s)",
    { meta: { requirement: ["AUTHORIZATION-UI-0002"], testcase: ["ACCESS-TC-0233:vx43LS7n"] } },
    async (earlier, then, late) => {
      const server = statements();
      await open(server);
      await expect.element(status).toHaveTextContent("Page 1 of 3");
      const held = server.hold();
      if (earlier === "search") {
        search("org");
      } else {
        await userEvent.click(next);
      }
      await vi.waitFor(() => expect(server.asked().at(-1)).toEqual(earlier === "search" ? ["org", 1] : ["", 2]));
      held.resume();

      if (then === "previous") {
        await userEvent.click(previous);
      } else {
        search(then);
      }
      const latest = then === "group" ? "group_read" : "organization_rule_0";
      const summary = then === "group" ? "" : "Page 1 of 3";
      const count = then === "group" ? 1 : 10;

      await vi.waitFor(() => {
        expect(status.element().textContent).toBe(summary);

        expect(
          dialog
            .getByRole("listitem")
            .filter({ has: page.getByRole("checkbox") })
            .elements(),
        ).toHaveLength(count);
      });

      held.answer(late === "success");
      await later();

      await expect.element(entry(latest)).toBeVisible();
      expect(dialog.getByRole("checkbox").elements()).toHaveLength(count);
      expect(status.element().textContent).toBe(summary);
      expect(page.getByRole("alert").elements()).toHaveLength(0);
    },
  );

  test(
    "[#807] neither replacing a search nor closing the picker is an error",
    {
      meta: { requirement: ["AUTHORIZATION-UI-0002"], testcase: ["ACCESS-TC-0234:9kF716YI"] },
    },
    async () => {
      const logged = vi.spyOn(console, "error");
      const server = Object.assign(statements(), { noticesAborts: true });
      const { onError } = await open(server);
      await expect.element(status).toHaveTextContent("Page 1 of 3");

      const held = server.hold();
      search("org");
      await vi.waitFor(() => expect(server.asked().at(-1)).toEqual(["org", 1]));
      search("group");
      await later();
      expect(page.getByRole("alert").elements()).toHaveLength(0);
      await userEvent.click(dialog.getByRole("button", { name: "Cancel" }));
      held.answer();
      await later();

      expect(onError).not.toHaveBeenCalled();
      expect(logged).not.toHaveBeenCalled();
      logged.mockRestore();
    },
  );

  test(
    "[#807] closing right after typing sends no search",
    {
      meta: { requirement: ["AUTHORIZATION-UI-0002"], testcase: ["ACCESS-TC-0235:ahirKm9H"] },
    },
    async () => {
      const server = statements();
      await open(server);
      await expect.element(status).toHaveTextContent("Page 1 of 3");
      server.list.mockClear();

      // The dialog is still there, closing, when the pause ends.
      const slow = document.createElement("style");
      document.head.append(slow);
      slow.textContent = "* { animation-duration: 1s !important; transition-duration: 1s !important; }";
      typeQuickly(field.element(), "group");
      fireEvent.click(dialog.getByRole("button", { name: "Cancel" }).element());
      await later();
      await expect.element(dialog).toBeInTheDocument();
      slow.remove();

      expect(server.asked()).toEqual([]);
    },
  );
});

describe("[#807] states", { tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine] }, () => {
  test.each([
    ["entries", "", "Page 1 of 3"],
    ["nothing", "zzz", "No statements found."],
  ])(
    "[#807] while a search is under way after %s, nothing earlier passes for its result",
    { meta: { requirement: ["AUTHORIZATION-UI-0002"], testcase: ["ACCESS-TC-0236:fcNAFhLK"] } },
    async (_, before, shown) => {
      const server = statements();
      await open(server);
      search(before);
      await expect.element(dialog.getByText(shown)).toBeVisible();
      const held = server.hold();

      search("g");

      const expectSearching = () => {
        expect(status.element().textContent).toBe("Searching…");
        expect(dialog.getByText(shown, { exact: false }).elements()).toHaveLength(0);
        for (const checkbox of dialog.getByRole("checkbox").elements()) {
          expect(checkbox.closest("[inert]")).not.toBeNull();
        }
      };

      expectSearching();
      search("group");
      await vi.waitFor(() => expect(server.asked().at(-1)).toEqual(["group", 1]));
      expectSearching();

      held.answer();
      await expect.element(entry("group_read")).toBeVisible();
      expect(dialog.getByRole("checkbox").element().closest("[inert]")).toBeNull();
    },
  );

  test.each([["search"], ["page"]])(
    "[#807] a failed %s says so and can be repeated",
    { meta: { requirement: ["AUTHORIZATION-UI-0002"], testcase: ["ACCESS-TC-0237:gkiJm0Ay"] } },
    async (what) => {
      const server = statements();
      await open(server);
      await expect.element(status).toHaveTextContent("Page 1 of 3");
      server.failing = true;
      if (what === "search") {
        search("org");
      } else {
        await userEvent.click(next);
      }

      await expect.element(dialog.getByRole("alert")).toBeVisible();
      await expect.element(dialog.getByText("No statements found.", { exact: false })).not.toBeInTheDocument();
      await expect.element(dialog.getByText(/^Page/)).not.toBeInTheDocument();

      server.failing = false;
      server.list.mockClear();
      await userEvent.click(dialog.getByRole("button", { name: "Try again" }));
      await expect.element(status).toHaveTextContent(what === "search" ? "Page 1 of 2" : "Page 2 of 3");
      expect(server.asked()).toEqual([what === "search" ? ["org", 1] : ["", 2]]);
      await expect.element(dialog.getByRole("alert")).not.toBeInTheDocument();

      server.failing = true;
      search("ticket");
      await expect.element(dialog.getByRole("alert")).toBeVisible();
      server.failing = false;
      search("group");
      await expect.element(entry("group_read")).toBeVisible();
      await expect.element(dialog.getByRole("alert")).not.toBeInTheDocument();
    },
  );

  test("[#807] a failed page leaves the way back", { meta: { requirement: ["AUTHORIZATION-UI-0002"] } }, async () => {
    const server = statements();
    await open(server);
    await userEvent.click(next);
    await expect.element(status).toHaveTextContent("Page 2 of 3");
    server.failing = true;
    (next.element() as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");

    await expect.element(dialog.getByRole("alert")).toBeVisible();
    await expect.element(next).toHaveAttribute("aria-disabled", "true");
    await expect.element(next).toHaveFocus();
    server.failing = false;
    await userEvent.click(previous);
    await expect.element(status).toHaveTextContent("Page 2 of 3");
  });

  test(
    "[#807] a failed search keeps the text and the choices",
    {
      meta: { requirement: ["AUTHORIZATION-UI-0002"], testcase: ["ACCESS-TC-0238:H77g9vLn"] },
    },
    async () => {
      const server = statements();
      const { picked } = await open(server);
      await userEvent.click(entry("organization_rule_3"));
      server.failing = true;
      search("org");

      await expect.element(dialog.getByRole("alert")).toBeVisible();
      await expect.element(field).toHaveValue("org");
      await expect.element(dialog.getByText("1 selected")).toBeVisible();
      await done();
      expect(ids(picked)).toEqual(["id-3"]);
    },
  );

  test(
    "[#807] a screen reader hears that a picker searches, finds nothing or fails",
    {
      meta: { requirement: ["AUTHORIZATION-UI-0002"], testcase: ["ACCESS-TC-0248:1Wt0tOjn"] },
    },
    async () => {
      const server = statements();
      await open(server);
      await expect.element(status).toHaveTextContent("Page 1 of 3");
      // A region is only announced when it was there before its text.
      const regions = dialog.getByRole("status").elements();
      const spoken = () => regions.map((region) => region.isConnected && region.textContent).join("");

      const held = server.hold();
      search("zzz");
      expect(spoken()).toBe("Searching…");
      await vi.waitFor(() => expect(server.asked().at(-1)).toEqual(["zzz", 1]));
      held.answer();
      await vi.waitFor(() => expect(spoken()).toBe("No statements found."));

      server.failing = true;
      search("org");
      await expect.element(dialog.getByRole("alert")).toMatchTextContent(/Unable|try again/i);
      expect(spoken()).toBe("");
    },
  );

  test(
    "[#807] the focus and every letter stay while the picker searches and pages",
    {
      meta: { requirement: ["AUTHORIZATION-UI-0002"], testcase: ["ACCESS-TC-0247:kIXoWmKR"] },
    },
    async () => {
      await open(statements());
      await expect.element(status).toHaveTextContent("Page 1 of 3");
      await userEvent.type(field, "org");
      await expect.element(status).toHaveTextContent("Page 1 of 2");
      await expect.element(field).toHaveFocus();
      await userEvent.keyboard("anization");
      await expect.element(field).toHaveValue("organization");
      await expect.element(field).toHaveFocus();
      await expect.element(status).toHaveTextContent("Page 1 of 2");

      (next.element() as HTMLElement).focus();
      await userEvent.keyboard("{Enter}");
      await expect.element(status).toHaveTextContent("Page 2 of 2");
      expect(dialog.element().contains(document.activeElement)).toBe(true);
    },
  );
});

describe("[#807] pages", { tags: [Features.Access, Features.Organizations, Features.People] }, () => {
  test(
    "[#807] the page and the number of pages belong together",
    { tags: [Browsers.Fine], meta: { requirement: ["AUTHORIZATION-UI-0002"], testcase: ["ACCESS-TC-0239:dKRzqXPs"] } },
    async () => {
      const server = statements();
      await open(server);
      await expect.element(status).toHaveTextContent("Page 1 of 3");
      const seen: string[] = [];

      const observer = new MutationObserver(() =>
        seen.push(dialog.element().textContent.match(/Page \d+ of \d+/)?.[0] ?? ""),
      );

      observer.observe(dialog.element(), { subtree: true, childList: true, characterData: true });

      const held = server.hold();
      await userEvent.click(next);
      await vi.waitFor(() => expect(server.asked().at(-1)).toEqual(["", 2]));
      held.answer();
      await expect.element(status).toHaveTextContent("Page 2 of 3");
      observer.disconnect();

      expect(new Set(seen.filter(Boolean))).toEqual(new Set(["Page 2 of 3"]));
    },
  );

  test(
    "[#807] every answer opens at its start, and a choice leaves the results where they are",
    { tags: [Browsers.Fine], meta: { requirement: ["AUTHORIZATION-UI-0002"], testcase: ["ACCESS-TC-0259:9_KEbM0z"] } },
    async () => {
      await page.viewport(1024, 600);
      await open(statements());
      await expect.element(status).toHaveTextContent("Page 1 of 3");
      const region = scrollable(dialog.element())[0] as Element;

      const toEnd = () => {
        region.scrollTop = region.scrollHeight;
        expect(region.scrollTop).toBeGreaterThan(0);
      };

      toEnd();
      const end = region.scrollTop;
      fireEvent.click(dialog.getByRole("checkbox").last().element());
      await expect.element(dialog.getByText("1 selected")).toBeVisible();
      expect(region.scrollTop).toBe(end);

      await userEvent.click(next);
      await expect.element(status).toHaveTextContent("Page 2 of 3");
      expect(region.scrollTop).toBe(0);
      toEnd();
      search("organization");
      await expect.element(status).toHaveTextContent("Page 1 of 2");
      expect(region.scrollTop).toBe(0);
    },
  );

  test(
    "[#807] nothing leads beyond the first and the last page",
    { tags: [Browsers.Fine], meta: { requirement: ["AUTHORIZATION-UI-0002"], testcase: ["ACCESS-TC-0240:cWoqSctr"] } },
    async () => {
      const server = statements();
      await open(server);
      await expect.element(status).toHaveTextContent("Page 1 of 3");
      server.list.mockClear();

      const pressDisabled = async (link: typeof next) => {
        const element = link.element() as HTMLElement;
        expect(element).toHaveAttribute("aria-disabled", "true");
        expect(getComputedStyle(element).pointerEvents).toBe("none");
        element.focus();
        await userEvent.keyboard("{Enter}");
        fireEvent.click(element);
      };

      await pressDisabled(previous);
      expect(server.asked()).toEqual([]);

      for (let press = 0; press < 6; press++) {
        fireEvent.click(next.element());
      }
      await expect.element(status).toHaveTextContent("Page 3 of 3");
      await expect.element(entry("ticket_rule_24")).toBeVisible();
      server.list.mockClear();
      await pressDisabled(next);
      expect(server.asked()).toEqual([]);
      await expect.element(status).toHaveTextContent("Page 3 of 3");
    },
  );

  test(
    "[#807] pages are offered only when there are several",
    { tags: [Browsers.Fine], meta: { requirement: ["AUTHORIZATION-UI-0002"], testcase: ["ACCESS-TC-0241:bcd1QlMD"] } },
    async () => {
      await open(statements());
      await expect.element(next).toBeVisible();

      search("group");
      await expect.element(entry("organization_rule_0")).not.toBeInTheDocument();
      await expect.element(next).not.toBeInTheDocument();
      await expect.element(dialog.getByText(/^Page/)).not.toBeInTheDocument();

      search("zzz");
      await expect.element(dialog.getByText("No statements found.")).toBeVisible();
      await expect.element(next).not.toBeInTheDocument();

      search("");
      await expect.element(next).toBeVisible();
      await expect.element(status).toHaveTextContent("Page 1 of 3");
    },
  );

  test.each([
    [12, "Page 2 of 2", "organization_rule_10"],
    [5, "", "organization_rule_0"],
  ])(
    "[#807] a page that others emptied leads back to the last one, with %i entries left",
    { tags: [Browsers.Fine], meta: { requirement: ["AUTHORIZATION-UI-0002"], testcase: ["ACCESS-TC-0242:zQoX7M-L"] } },
    async (left, summary, first) => {
      const server = statements();
      await open(server);
      await userEvent.click(next);
      await expect.element(status).toHaveTextContent("Page 2 of 3");
      server.items = catalog.slice(0, left);
      await userEvent.click(next);

      await expect.element(entry(first)).toBeVisible();
      await vi.waitFor(() => expect(status.element().textContent).toBe(summary));
    },
  );
});

const box = (element: Element) => {
  const { x, y, width, height } = element.getBoundingClientRect();

  return [x, y, width, height].map((value) => Math.round(value));
};

/** Whether nothing cuts off or covers the element, so that it can be read and pressed. */
function expectInReach(element: Element) {
  const { left, right, top, bottom } = element.getBoundingClientRect();
  for (const [x, y] of [
    [left + 2, top + 2],
    [right - 2, bottom - 2],
  ] as const) {
    const hit = document.elementFromPoint(x, y);
    expect(hit && (element.contains(hit) || hit.contains(element)), element.outerHTML.slice(0, 80)).toBe(true);
  }
  expect(left).toBeGreaterThanOrEqual(0);
  expect(top).toBeGreaterThanOrEqual(0);
  expect(right).toBeLessThanOrEqual(innerWidth);
  expect(bottom).toBeLessThanOrEqual(innerHeight);
}

/** Scrolls to the element and checks it. */
function reach(element: Element) {
  element.scrollIntoView({ block: "center" });
  expectInReach(element);
}

function scrollable(root: Element) {
  return [root, ...root.querySelectorAll("*")].filter((element) => {
    const { overflowX, overflowY } = getComputedStyle(element);

    return (
      (/auto|scroll/.test(overflowY) && element.scrollHeight > element.clientHeight) ||
      (/auto|scroll/.test(overflowX) && element.scrollWidth > element.clientWidth)
    );
  });
}

/** The parts of a text that share a line. */
function linesOf(element: Element) {
  const lines = new Map<number, string>();
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    for (const [index, letter] of [...(node.textContent ?? "")].entries()) {
      const range = document.createRange();
      range.setStart(node, index);
      range.setEnd(node, index + 1);
      const top = Math.round(range.getBoundingClientRect().top);
      lines.set(top, (lines.get(top) ?? "") + letter);
    }
  }

  return [...lines.values()];
}

async function expectPickerInPlace(width: number, height: number) {
  await page.viewport(width, height);
  const server = statements();
  const held = server.hold();
  await open(server);
  await animationsEnd();

  const boxes = () =>
    [dialog, field, dialog.getByRole("button", { name: "Cancel" }), dialog.getByRole("button", { name: "Done" })].map(
      (part) => box(part.element()),
    );

  const loading = boxes();

  held.answer();
  await expect.element(status).toHaveTextContent("Page 1 of 3");
  expect(boxes()).toEqual(loading);
  search("group");
  expect(boxes()).toEqual(loading);
  await expect.element(entry("organization_rule_0")).not.toBeInTheDocument();
  expect(boxes()).toEqual(loading);
  search("zzz");
  await expect.element(dialog.getByText("No statements found.")).toBeVisible();
  expect(boxes()).toEqual(loading);
  server.failing = true;
  search("org");
  await expect.element(dialog.getByRole("alert")).toBeVisible();
  expect(boxes()).toEqual(loading);
  server.failing = false;
  search("");
  await expect.element(status).toHaveTextContent("Page 1 of 3");
  expect(boxes()).toEqual(loading);
}

async function expectOnlyResultsScroll(width: number, height: number, locale: keyof typeof messages, count: number) {
  await page.viewport(width, height);
  const items = Array.from({ length: 50 }, (_, index) => item(index, longCode(index)));
  const selected = items.slice(10, 10 + count).map(({ id, code }) => ({ id, code, displayName: code }));
  await open(statements(items), { locale, selected });
  const rows = dialog.getByRole("checkbox");
  await vi.waitFor(() => expect(rows.elements()).toHaveLength(10));
  await animationsEnd();

  const last = rows.last().element().closest("li");
  last?.scrollIntoView({ block: "nearest" });
  expectInReach(last as Element);
  const { count: selectedText, cancel, done: doneText } = messages[locale].people.picker;

  const fixed = [
    dialog.getByRole("heading"),
    field,
    dialog.getByText(selectedText.replace("{count}", String(count))),
    dialog.getByRole("button", { name: cancel }),
    dialog.getByRole("button", { name: doneText }),
  ];

  for (const part of fixed) {
    expectInReach(part.element());
  }

  const scrolling = scrollable(document.documentElement);
  expect(scrolling).toHaveLength(1);
  expect(scrolling[0]?.contains(last)).toBe(true);
  expect(scrolling[0]?.scrollWidth).toBe(scrolling[0]?.clientWidth);
  expect(dialog.element().scrollTop).toBe(0);
}

async function expectEveryResultInReach(width: number, height: number) {
  await page.viewport(width, height);
  await open(statements());
  await expect.element(status).toHaveTextContent("Page 1 of 3");
  await animationsEnd();

  for (const checkbox of dialog.getByRole("checkbox").elements()) {
    const row = checkbox.closest("li");
    reach(row as Element);
    fireEvent.click(checkbox);
  }
  await expect.element(dialog.getByText("10 selected")).toBeInTheDocument();
  reach(dialog.getByRole("button", { name: "Cancel" }).element());
  reach(dialog.getByRole("button", { name: "Done" }).element());
  // What scrolls must also scroll for a pointer, which excludes hidden overflow.
  for (let parent = field.element().parentElement; parent; parent = parent.parentElement) {
    if (parent.scrollHeight > parent.clientHeight + 1 && dialog.element().contains(parent)) {
      expect(getComputedStyle(parent).overflowY).toBe("auto");
    }
  }
}

describe("[#807] layout", { tags: [Features.Access, Features.Organizations, Features.People] }, () => {
  const inPlace = "[#807] the picker stays in place in every state at %i x %i";
  const pickerRequirement = ["AUTHORIZATION-UI-0002"];

  test.each([[1280, 800]])(
    inPlace,
    { tags: [Browsers.Fine], meta: { requirement: pickerRequirement, testcase: ["ACCESS-TC-0243:aBXeT8wu"] } },
    expectPickerInPlace,
  );

  test.each([[390, 844]])(
    inPlace,
    {
      tags: [Browsers.Touch],
      meta: { requirement: pickerRequirement, testcase: ["ACCESS-ASSIGNMENT-TC-0001:6okHn7PR"] },
    },
    expectPickerInPlace,
  );

  const onlyResults = "[#807] only the results scroll at %i x %i in %s with %i choices";

  test.each([
    [1280, 600, "en", 0],
    [1280, 600, "en", 40],
  ] as const)(
    onlyResults,
    { tags: [Browsers.Fine], meta: { requirement: pickerRequirement, testcase: ["ACCESS-TC-0244:kFh7DbTY"] } },
    expectOnlyResultsScroll,
  );

  test.each([
    [390, 664, "vi", 40],
    [320, 568, "ja", 40],
  ] as const)(
    onlyResults,
    {
      tags: [Browsers.Touch],
      meta: { requirement: pickerRequirement, testcase: ["ACCESS-ASSIGNMENT-TC-0002:EuxEpRV5"] },
    },
    expectOnlyResultsScroll,
  );

  test.each([
    ["organization_administrator_access_statement_create_allow", /_$/],
    ["x".repeat(100), /x$/],
  ])(
    "[#807] the whole code %s can be read at 320 pixels",
    { tags: [Browsers.Touch], meta: { requirement: pickerRequirement, testcase: ["ACCESS-TC-0245:zbjyaSY6"] } },
    async (code, end) => {
      await page.viewport(320, 568);
      await open(statements([item(0, code)]));
      await userEvent.click(dialog.getByRole("checkbox"));
      await animationsEnd();

      for (const shown of [dialog.getByRole("listitem").getByText(code), dialog.getByRole("group").getByText(code)]) {
        const element = shown.element();
        const lines = linesOf(element);
        expect(lines.join("")).toBe(code);
        expect(lines.length).toBeGreaterThan(1);
        expect(lines.slice(0, -1).every((line) => end.test(line))).toBe(true);
        for (let parent: Element | null = element; parent; parent = parent.parentElement) {
          expect(parent.scrollWidth).toBeLessThanOrEqual(Math.max(parent.clientWidth, element.scrollWidth));
        }
        expect(element.getBoundingClientRect().right).toBeLessThanOrEqual(320);
      }

      expect(
        scrollable(document.documentElement).every(({ scrollWidth, clientWidth }) => scrollWidth <= clientWidth),
      ).toBe(true);
    },
  );

  const inReach = "[#807] every result and the buttons can be reached in a low window of %i x %i";

  test.each([
    [844, 390],
    [667, 375],
    [640, 360],
  ])(
    inReach,
    { tags: [Browsers.Touch], meta: { requirement: pickerRequirement, testcase: ["ACCESS-TC-0258:HbRi72iG"] } },
    expectEveryResultInReach,
  );

  test.each([
    [640, 360],
    [320, 256],
  ])(
    inReach,
    {
      tags: [Browsers.Fine],
      meta: { requirement: pickerRequirement, testcase: ["ACCESS-ASSIGNMENT-TC-0004:F8XY63Iq"] },
    },
    expectEveryResultInReach,
  );
});

describe("choices", { tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine] }, () => {
  test(
    "Done while a search waits or loads returns every choice",
    {
      meta: { requirement: ["AUTHORIZATION-UI-0002"], testcase: ["ACCESS-TC-0250:T1AtidBm"] },
    },
    async () => {
      for (const loading of [false, true]) {
        const server = statements();
        const { picked } = await open(server);
        await userEvent.click(entry("organization_rule_1"));
        await userEvent.click(next);
        await userEvent.click(entry("group_read"));
        const held = server.hold();
        search("org");
        if (loading) {
          await vi.waitFor(() => expect(server.asked().at(-1)).toEqual(["org", 1]));
        }
        fireEvent.click(dialog.getByRole("button", { name: "Done" }).element());
        await vi.waitFor(() => expect(ids(picked)).toEqual(["id-1", "id-12"]));
        held.answer();
        await later();
        expect(picked).toHaveBeenCalledOnce();
        cleanup();
      }
    },
  );

  test.each([
    ["Cancel", async () => userEvent.click(dialog.getByRole("button", { name: "Cancel" }))],
    ["Escape", async () => userEvent.keyboard("{Escape}")],
    ["the close button", async () => userEvent.click(dialog.getByRole("button", { name: "Close" }))],
  ])(
    "%s changes nothing, and the next opening starts afresh",
    { meta: { requirement: ["AUTHORIZATION-UI-0002"], testcase: ["ACCESS-TC-0251:oi8LHcI2"] } },
    async (_, leave) => {
      const { picked } = await open(statements(), { selected: [chosen(1)] });
      await userEvent.click(next);
      await userEvent.click(entry("group_read"));
      await expect.element(dialog.getByText("2 selected")).toBeVisible();
      search("org");
      await expect.element(status).toHaveTextContent("Page 1 of 2");
      await leave();
      await vi.waitFor(() => expect(picked.mock.calls).toEqual([[undefined]]));
      await expect.element(dialog).not.toBeInTheDocument();

      await userEvent.click(page.getByRole("button", { name: "Pick" }));
      await expect.element(status).toHaveTextContent("Page 1 of 3");
      await expect.element(field).toHaveValue("");
      await expect.element(dialog.getByText("1 selected")).toBeVisible();
    },
  );

  test(
    "where one person is chosen, another replaces them",
    {
      meta: { requirement: ["AUTHORIZATION-UI-0006"], testcase: ["ACCESS-TC-0252:d1BbClJA"] },
    },
    async () => {
      const { picked } = await open(statements(), { kind: "people", single: true });
      await userEvent.click(entry("organization_rule_1"));
      await userEvent.click(next);
      await expect.element(status).toHaveTextContent("Page 2 of 3");
      await userEvent.click(entry("ticket_rule_15"));
      await expect.element(dialog.getByText("1 selected")).toBeVisible();
      search("group");
      await userEvent.click(entry("group_read"));
      await expect.element(dialog.getByText("1 selected")).toBeVisible();
      await done();
      expect(ids(picked)).toEqual(["id-12"]);
    },
  );

  test(
    "a picker never shows entries of another kind or access scope",
    {
      meta: { requirement: ["AUTHORIZATION-UI-0006", "AUTHORIZATION-FR-0018"], testcase: ["ACCESS-TC-0253:5UIAMjrq"] },
    },
    async () => {
      const [instance, acme, roles] = ["instance", "acme", "role"].map((name) =>
        statements([item(0, name + "_entry")]),
      );

      const client = queryClient();

      const show = (list: unknown, kind: PickerProperties["kind"]) => (
        <NextIntlClientProvider locale="en" messages={english}>
          <QueryClientProvider client={client}>
            <SDKProvider sdk={{ statements: { list }, roles: { list } } as never}>
              <DialogScope>
                <Opener kind={kind} selected={[]} onPicked={() => {}} />
              </DialogScope>
            </SDKProvider>
          </QueryClientProvider>
        </NextIntlClientProvider>
      );

      const view = render(show(instance?.list, "statements"));
      let shown = "instance_entry";
      for (const [server, kind, code] of [
        [undefined, "statements", ""],
        [acme, "statements", "acme_entry"],
        [roles, "roles", "role_entry"],
      ] as const) {
        const held = server?.hold();
        if (server) {
          view.rerender(show(server.list, kind));
        }
        await userEvent.click(page.getByRole("button", { name: "Pick" }));
        if (held) {
          await expect.element(status).toHaveTextContent("Searching…");
          expect(dialog.getByText(shown, { exact: false }).elements()).toHaveLength(0);
          held.answer();
          shown = code;
        }
        await expect.element(entry(shown)).toBeVisible();
        expect(dialog.getByRole("checkbox").elements()).toHaveLength(1);
        await userEvent.click(dialog.getByRole("button", { name: "Cancel" }));
        await expect.element(dialog).not.toBeInTheDocument();
      }
    },
  );
});
