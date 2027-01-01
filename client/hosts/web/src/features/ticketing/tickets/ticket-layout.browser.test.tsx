import { cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, onTestFinished, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { AllowedUi } from "#/test/AllowedUi.tsx";
import { FeatureTestProvider } from "#/test/FeatureTestProvider.tsx";
import "#/test/application-styles.ts";
import { animationsEnd } from "#/test/search-server.ts";
import { settingsIn, type TestZone } from "#/test/time-zones.ts";
import { CreateTicket } from "./CreateTicket.tsx";
import { TicketDetail } from "./TicketDetail.tsx";
import { Browsers, Features } from "../../../../../../test/tags";

// next/link reads build-time variables that only the Next.js compiler replaces.
vi.hoisted(() => Object.assign(globalThis, { process: { env: {} } }));
vi.mock("#/internal/runtime/session/session-recovery.ts", () => ({ useSessionRecovery: () => () => false }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(cleanup);

const id = "0198b1c2-0000-7000-8000-000000000001";
const jane = { id: "jane", displayName: "Jane Miller" };
const instant = (minute: number) => new Date(Date.UTC(2026, 11, 25, 2, minute)).toISOString();

const ok = (data: unknown, totalItems = 0) => ({
  ok: true,
  value: {
    success: true,
    data,
    meta: {
      pagination: {
        type: "offset",
        offset: { currentPage: 1, pageSize: 20, totalItems, totalPages: Math.ceil(totalItems / 20) },
      },
    },
  },
});

const field = (key: string, dataType: string, label = key, constraints = {}) => ({
  fieldId: key,
  key,
  dataType,
  labels: { en: label },
  required: false,
  constraints,
});

const choice = (key: string, label: string) => ({ key, labels: { en: label } });

const paragraphs = (count: number) =>
  Array.from({ length: count }, (_, index) => `Paragraph ${index + 1} of the description.`).join("\n\n");

interface Setup {
  fields: ReturnType<typeof field>[];
  values: Record<string, unknown>;
  timeZone?: TestZone;
}

/** A server that holds one Ticket of one Type, and one discussion with an edited and a deleted comment. */
function ticketServer({ fields, values, timeZone = "UTC" }: Setup, revisions = ["The first text", "The edited text"]) {
  const template = { id: "v1", version: 1, status: "ACTIVE", fields };
  const type = { id: "incident", key: "incident", name: "Incident", status: "ACTIVE", currentTemplate: template };
  const ticket = { id, title: "VPN is down", status: "Open", ticketTypeId: "incident", customFields: values };

  const discussion = {
    id: "one",
    title: "Rollback",
    description: "About the rollback",
    author: jane,
    createdAt: instant(0),
    lastActivityAt: instant(0),
    commentCount: 2,
  };

  let restored = false;

  const restoreComment = vi.fn(async () => {
    restored = true;

    return ok({ id: "c1" });
  });

  const edited = {
    id: "c0",
    author: jane,
    createdAt: instant(1),
    version: revisions.length - 1,
    body: revisions.at(-1),
    editedAt: instant(40),
    permissions: { edit: true, delete: true, restore: false },
  };

  const removed = () => {
    const common = { id: "c1", author: jane, createdAt: instant(2), version: 0 };

    return restored
      ? { ...common, body: "A restored text", permissions: { edit: true, delete: true, restore: false } }
      : {
          ...common,
          deletion: {
            deletedAt: instant(30),
            deletedBy: jane,
            expiresAt: instant(50),
            purged: false,
            restorable: true,
          },
          permissions: { edit: false, delete: false, restore: true },
        };
  };

  const sdk = {
    tickets: {
      get: async () => ok({ ticket, template }),
      history: async () => ok([]),
      create: async () => ok({ id }),
      update: async () => ok({}),
    },
    ticketTypes: { list: async () => ok([type]) },
    accountSettings: { get: async () => ok(settingsIn(timeZone)) },
    ticketDiscussions: {
      list: async () => ok([discussion], 1),
      get: async () => ok(discussion),
      listComments: async () => ok([edited, removed()], 2),
      restoreComment,
      listRevisions: async () =>
        ok(revisions.map((body, index) => ({ number: index + 1, body, editor: jane, createdAt: instant(index) }))),
    },
  };

  return { sdk, restoreComment };
}

function show(sdk: object, screen: ReactNode) {
  render(
    <FeatureTestProvider sdk={sdk}>
      <AllowedUi>{screen}</AllowedUi>
    </FeatureTestProvider>,
  );
}

async function onScreen(width: number, height: number) {
  const { innerWidth, innerHeight } = globalThis;

  onTestFinished(async () => {
    window.scrollTo(0, 0);
    await page.viewport(innerWidth, innerHeight);
  });

  await page.viewport(width, height);
}

const button = (name: string | RegExp) => page.getByRole("button", { name });
const properties = () => page.getByRole("region", { name: "Ticket properties" }).element();
const description = () => page.getByRole("region", { name: "Ticket description" }).element();

function expectWithinWidth(element: Element) {
  const { left, right, width } = element.getBoundingClientRect();
  expect(width).toBeGreaterThan(0);
  expect(left).toBeGreaterThanOrEqual(-0.5);
  expect(right).toBeLessThanOrEqual(window.innerWidth + 0.5);
}

const expectNoSidewaysScroll = () =>
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);

const withDescription = (count: number, extra: number): Setup => {
  const others = Array.from({ length: extra }, (_, index) => `field-${index + 1}`);

  return {
    fields: [field("description", "STRING"), ...others.map((key) => field(key, "STRING"))],
    values: {
      description: paragraphs(count),
      ...Object.fromEntries(others.map((key, index) => [key, `value-${index + 1}`])),
    },
  };
};

const lastParagraph = (count: number) => page.getByText(`Paragraph ${count} of the description.`, { exact: true });

/** How far the Description starts below Properties. */
const gapBelowProperties = () =>
  description().getBoundingClientRect().top - properties().getBoundingClientRect().bottom;

test(
  "on a wide screen, Properties stays in view while a long Description scrolls, and its last value can be reached",
  {
    tags: [Features.Tickets, Browsers.Fine],
    meta: { requirement: ["TICKET-UI-0003"], testcase: ["TICKET-SCREENS-TC-0196:lvP90tFa"] },
  },
  async () => {
    await onScreen(1440, 700);
    show(ticketServer(withDescription(150, 25)).sdk, <TicketDetail id={id} />);
    await expect.element(lastParagraph(150)).toBeInTheDocument();
    const panel = properties();
    expect(panel.scrollHeight).toBeGreaterThan(panel.clientHeight);

    window.scrollTo(0, 1500);

    await expect.poll(() => window.scrollY).toBeGreaterThan(1000);
    expect(description().getBoundingClientRect().top).toBeLessThan(0);
    const { top, bottom } = panel.getBoundingClientRect();
    expect(top).toBeGreaterThanOrEqual(0);
    expect(bottom).toBeLessThanOrEqual(window.innerHeight + 0.5);
    const scrolled = window.scrollY;

    panel.scrollTop = panel.scrollHeight;

    const last = page.getByText("value-25", { exact: true }).element().getBoundingClientRect();
    expect(last.top).toBeGreaterThanOrEqual(top);
    expect(last.bottom).toBeLessThanOrEqual(bottom + 0.5);
    expect(window.scrollY).toBe(scrolled);
  },
);

test.each([
  [390, 844],
  [1024, 768],
])(
  "on a compact screen of %i by %i, Properties comes before Description and scrolls away with the page",
  {
    tags: [Features.Tickets, Browsers.Touch],
    meta: { requirement: ["TICKET-UI-0003"], testcase: ["TICKET-SCREENS-TC-0197:oMVzHsBm"] },
  },
  async (width, height) => {
    await onScreen(width, height);
    show(ticketServer(withDescription(100, 5)).sdk, <TicketDetail id={id} />);
    await expect.element(lastParagraph(100)).toBeInTheDocument();
    expect(gapBelowProperties()).toBeGreaterThanOrEqual(0);

    window.scrollTo(0, 1500);

    await expect.poll(() => window.scrollY).toBeGreaterThan(1000);
    expect(properties().getBoundingClientRect().bottom).toBeLessThan(0);
    expect(gapBelowProperties()).toBeGreaterThanOrEqual(0);
  },
);

const tableRow = (cells: string[]) => `| ${cells.join(" | ")} |`;

/** The nearest box around the element, or the element, that scrolls sideways. */
function sidewaysScroller(element: Element) {
  let current: Element | null = element;

  while (
    current &&
    !(current.scrollWidth > current.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(current).overflowX))
  ) {
    current = current.parentElement;
  }

  return current;
}

test(
  "on a phone, a wide table and a long line of code scroll inside themselves, and long values wrap",
  {
    tags: [Features.Tickets, Browsers.Touch],
    meta: { requirement: ["TICKET-UI-0003"], testcase: ["TICKET-SCREENS-TC-0198:aVnvmfM8"] },
  },
  async () => {
    const columns = Array.from({ length: 10 }, (_, index) => `Column ${index + 1}`);
    const rows = [columns, columns.map(() => "---"), columns.map(() => "Value")];
    const table = rows.map((cells) => tableRow(cells)).join("\n");
    const code = "```\nconst answer = " + "y".repeat(200) + ";\n```";
    const long = "x".repeat(200);
    const option = "The office that connects through the virtual private network of a partner company";
    await onScreen(390, 844);

    show(
      ticketServer({
        fields: [
          field("description", "STRING"),
          field("host", "STRING"),
          field("areas", "ENUM", "areas", { multiple: true, options: [choice("partner", option)] }),
        ],
        values: { description: `Intro paragraph\n\n${table}\n\n${code}`, host: long, areas: ["partner"] },
      }).sdk,
      <TicketDetail id={id} />,
    );

    await expect.poll(() => description().querySelector("table td")).not.toBeNull();
    await expect.poll(() => description().querySelector("code")).not.toBeNull();

    for (const wide of [description().querySelector("table")!, description().querySelector("code")!]) {
      const scroller = sidewaysScroller(wide)!;
      expect(scroller).not.toBeNull();
      expect(scroller.textContent).not.toContain("Intro paragraph");
      expectWithinWidth(scroller);
      scroller.scrollLeft = scroller.scrollWidth;
      expect(scroller.scrollLeft).toBeGreaterThan(0);
    }

    for (const value of [long, option]) {
      const shown = page.getByText(value, { exact: true }).element();
      expectWithinWidth(shown);
      expect(shown.scrollWidth).toBeLessThanOrEqual(shown.clientWidth + 1);
    }

    expectNoSidewaysScroll();
  },
);

const subject = (what: string) =>
  `The ${what} that the on-call engineer of the region confirmed with the customer after the incident`;

const office = (which: string) =>
  `${which} office that connects through the virtual private network of a partner company`;

const labels = { team: subject("team"), due: subject("time"), severity: subject("severity"), areas: subject("area") };
const offices = [choice("first", office("First")), choice("second", office("Second"))];

const longForm: Setup = {
  timeZone: "America/New_York",
  fields: [
    field("description", "STRING"),
    field("team", "STRING", labels.team),
    field("due", "DATETIME", labels.due),
    field("severity", "ENUM", labels.severity, { options: offices }),
    field("areas", "ENUM", labels.areas, { multiple: true, options: offices }),
  ],
  values: { team: "Network", due: "2026-11-01T06:30:00Z", severity: "first", areas: ["first", "second"] },
};

/** Both offsets of the repeated time, every field, the Ticket Type and the given actions are inside the window. */
async function expectWholeForm(type: ReturnType<typeof button>, actions: ReturnType<typeof button>[]) {
  const controls = [
    type,
    page.getByLabelText("Title"),
    page.getByLabelText("Status"),
    page.getByLabelText(labels.team),
    page.getByLabelText(labels.severity),
    page.getByLabelText(labels.areas),
    page.getByLabelText(`${labels.due}, date`),
    page.getByLabelText(`${labels.due}, time`),
    button("UTC-04:00"),
    button("UTC-05:00"),
    page.getByRole("textbox", { name: "description" }),
    ...actions,
  ];

  for (const control of controls) {
    await expect.element(control).toBeVisible();
    expectWithinWidth(control.element());
  }

  for (const label of document.querySelectorAll("form label")) {
    if (label.clientWidth > 1) {
      expectWithinWidth(label);
      expect(label.scrollWidth).toBeLessThanOrEqual(label.clientWidth + 1);
    }
  }

  expectNoSidewaysScroll();
}

const repeatedTime = { requirement: ["TICKET-UI-0002", "TICKET-UI-0004"], testcase: ["TICKET-FORMS-TC-0002:HobhOYGI"] };

test(
  "on a phone, the form of an edited Ticket shows every field and action without scrolling sideways",
  { tags: [Features.General, Features.Tickets, Browsers.Touch], meta: repeatedTime },
  async () => {
    await onScreen(390, 844);
    show(ticketServer(longForm).sdk, <TicketDetail id={id} />);

    await userEvent.click(button("Edit ticket"));

    await expectWholeForm(page.getByText("Incident", { exact: true }), [button("Cancel"), button("Save changes")]);
  },
);

async function pick(label: string, option: string) {
  await userEvent.click(page.getByLabelText(label));
  const entry = page.getByRole("option", { name: option });
  await expect.element(entry).toBeVisible();
  await userEvent.click(entry);
}

test(
  "on a phone, the form of a new Ticket shows every field and action without scrolling sideways",
  { tags: [Features.General, Features.Tickets, Browsers.Touch], meta: repeatedTime },
  async () => {
    await onScreen(390, 844);
    show(ticketServer(longForm).sdk, <CreateTicket />);
    await pick("Ticket type", "Incident");
    await pick(labels.severity, office("First"));
    // The Description editor keeps a list box of its own, so the options tell whether a popup is open.
    await expect.element(page.getByRole("option", { name: office("First") })).not.toBeInTheDocument();
    await pick(labels.areas, office("Second"));
    await userEvent.keyboard("{Escape}");
    await expect.element(page.getByRole("option", { name: office("Second") })).not.toBeInTheDocument();

    await userEvent.fill(page.getByLabelText(`${labels.due}, date`), "2026-11-01");
    await userEvent.fill(page.getByLabelText(`${labels.due}, time`), "01:30");

    await expectWholeForm(page.getByLabelText("Ticket type"), [
      page.getByRole("link", { name: "Cancel" }),
      button("Create ticket"),
    ]);
  },
);

test(
  "on a compact screen, New discussion shows only its icon, keeps its name and opens the form with a tap",
  {
    tags: [Features.Tickets, Browsers.Touch],
    meta: { requirement: ["TICKET-UI-0006"], testcase: ["TICKET-ACTIVITY-TC-0004:FP1mTGb4"] },
  },
  async () => {
    await onScreen(390, 844);
    show(ticketServer(withDescription(1, 0)).sdk, <TicketDetail id={id} />);
    const start = button("New discussion");
    await expect.element(start).toBeVisible();

    const text = start.element().querySelector("span")!;
    expect(text.textContent).toBe("New discussion");
    expect(getComputedStyle(text).display).toBe("none");
    expect(start.element().querySelector("svg")!.getBoundingClientRect().width).toBeGreaterThan(0);

    await userEvent.click(start);

    await expect.element(page.getByRole("heading", { name: "New discussion" })).toBeVisible();
    await expect.element(page.getByLabelText("Title")).toBeVisible();
  },
);

const comments = page.getByRole("region", { name: "Comments" }).getByRole("article");
const editedMark = /^Edited .* Show revision history$/;

/** Shown to a finger, which cannot hover: nothing hides the element or a box around it. */
const isPainted = (element: Element) => element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });

async function openRollback() {
  await userEvent.click(button(/Rollback/));
  await expect.element(comments.first()).toMatchTextContent("The edited text");
}

test(
  "with touch, Edit, Delete, Restore and the edited mark are shown without hover and each works with one tap",
  {
    tags: [Features.Audit, Features.Tickets, Browsers.Touch],
    meta: { requirement: ["TICKET-UI-0007"], testcase: ["TICKET-ACTIVITY-TC-0006:gD1uVI7M"] },
  },
  async () => {
    const server = ticketServer(withDescription(1, 0));
    await onScreen(390, 844);
    show(server.sdk, <TicketDetail id={id} />);
    await openRollback();

    const first = comments.first();
    const mark = first.getByRole("button", { name: editedMark });
    const edit = first.getByRole("button", { name: "Edit", exact: true });
    const remove = first.getByRole("button", { name: "Delete" });
    const restore = comments.nth(1).getByRole("button", { name: "Restore" });

    for (const control of [mark, edit, remove, restore]) {
      await expect.element(control).toBeVisible();
      expect(isPainted(control.element())).toBe(true);
    }

    await userEvent.click(mark);
    const history = page.getByRole("dialog", { name: "Revision history" });
    await expect.element(history).toBeVisible();
    await userEvent.click(history.getByRole("button", { name: "Close" }));
    await expect.element(history).not.toBeInTheDocument();

    await userEvent.click(edit);
    await expect.element(page.getByRole("textbox", { name: "Edit comment" })).toBeVisible();
    await userEvent.click(first.getByRole("button", { name: "Cancel" }));

    await userEvent.click(remove);
    const question = page.getByRole("alertdialog");
    await expect.element(question.getByRole("button", { name: "Delete comment" })).toBeVisible();
    await userEvent.click(question.getByRole("button", { name: "Cancel" }));
    await expect.element(question).not.toBeInTheDocument();

    await userEvent.click(restore);
    await expect.element(comments.nth(1)).toMatchTextContent("A restored text");
    expect(server.restoreComment).toHaveBeenCalledOnce();
  },
);

test(
  "on a phone, the revision history scrolls to its oldest revision, not sideways, and closes with a tap",
  {
    tags: [Features.Audit, Features.Tickets, Browsers.Touch],
    meta: { requirement: ["TICKET-UI-0007"], testcase: ["TICKET-ACTIVITY-TC-0007:6m9Xw1Zg"] },
  },
  async () => {
    const revisions = Array.from({ length: 11 }, (_, index) => `Revision ${index + 1} ${"word".repeat(40)}`);
    await onScreen(390, 844);
    show(ticketServer(withDescription(1, 0), [...revisions, "The edited text"]).sdk, <TicketDetail id={id} />);
    await openRollback();

    await userEvent.click(comments.first().getByRole("button", { name: editedMark }));

    const history = page.getByRole("dialog", { name: "Revision history" });
    await expect.element(history).toBeVisible();

    // Each later revision is a comparison, which loads its editor on demand and then takes its height.
    await expect.poll(() => history.element().querySelectorAll(".cm-content").length, { timeout: 10_000 }).toBe(11);

    await animationsEnd();
    const dialog = history.element();
    expect(dialog.scrollHeight).toBeGreaterThan(dialog.clientHeight);
    const oldest = dialog.querySelector("pre")!;

    oldest.scrollIntoView({ block: "end" });

    const box = dialog.getBoundingClientRect();
    expect(box.bottom).toBeLessThanOrEqual(window.innerHeight + 0.5);
    expect(oldest.getBoundingClientRect().bottom).toBeLessThanOrEqual(box.bottom + 0.5);
    expect(oldest.getBoundingClientRect().top).toBeGreaterThanOrEqual(box.top - 0.5);
    expect(dialog.scrollWidth).toBeLessThanOrEqual(dialog.clientWidth + 1);

    for (const text of dialog.querySelectorAll("h3, .cm-content, pre")) {
      expectWithinWidth(text);
    }

    expectNoSidewaysScroll();

    await userEvent.click(history.getByRole("button", { name: "Close" }));

    await expect.element(history).not.toBeInTheDocument();
  },
);
