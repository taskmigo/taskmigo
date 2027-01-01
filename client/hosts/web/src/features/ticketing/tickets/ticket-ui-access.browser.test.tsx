import { cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { DecidedUi } from "#/test/AllowedUi.tsx";
import { FeatureTestProvider } from "#/test/FeatureTestProvider.tsx";
import { settingsIn } from "#/test/time-zones.ts";
import { CreateTicket } from "./CreateTicket.tsx";
import { TicketDetail } from "./TicketDetail.tsx";
import { Tickets } from "./Tickets.tsx";
import { Browsers, Features } from "../../../../../../test/tags";

// next/link reads build-time variables that only the Next.js compiler replaces.
vi.hoisted(() => Object.assign(globalThis, { process: { env: {} } }));
vi.mock("#/internal/runtime/session/session-recovery.ts", () => ({ useSessionRecovery: () => () => false }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }) }));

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

const ok = (data: unknown) => ({
  ok: true,
  value: {
    success: true,
    data,
    meta: { pagination: { offset: { currentPage: 1, pageSize: 20, totalItems: 1, totalPages: 1 } } },
  },
});

const answer = (data: unknown) => async () => ok(data);

const field = (key: string, dataType: string, required = false) => ({
  fieldId: key,
  key,
  dataType,
  labels: { en: key },
  required,
  constraints: {},
});

const template = (salaryRequired = false) => [
  field("salary", "NUMBER", salaryRequired),
  field("team", "STRING"),
  field("description", "STRING"),
];

/** Fields whose stored values look empty or are easy to change by reading and writing them again. */
const kept = [
  field("count", "NUMBER"),
  field("urgent", "BOOLEAN"),
  { ...field("areas", "ENUM"), constraints: { multiple: true, options: [{ key: "lan" }, { key: "wan" }] } },
  field("due", "DATETIME"),
];

const incident = (salaryRequired = false) => ({
  id: "incident",
  key: "incident",
  name: "Incident",
  status: "ACTIVE",
  currentTemplate: {
    id: "incident-v1",
    version: 1,
    status: "ACTIVE",
    fields: [...template(salaryRequired), ...server.extraFields],
  },
});

const stored = { salary: 0, team: "Network", description: "Since Monday" };

const listed = {
  id: "one",
  title: "VPN is down",
  status: "Open",
  ticketTypeId: "incident",
  updatedAt: "2026-12-24T09:30:00Z",
};

const change = (name: string, before: unknown, after: unknown) => ({ field: name, sensitive: false, before, after });

const events = [
  {
    id: "event",
    operation: "UPDATE",
    actor: { id: "jane", username: "jane" },
    occurredAt: "2026-12-24T09:30:00Z",
    changes: [change("customFields.salary", 4100, 5200), change("customFields.team", "Desk", "Network")],
  },
];

const server = vi.hoisted(() => ({
  salaryRequired: false,
  customFields: {} as Record<string, unknown>,
  extraFields: [] as unknown[],
}));

const list = vi.fn<(input: Record<string, unknown>) => Promise<unknown>>();
const create = vi.fn<(input: unknown) => Promise<unknown>>();
const update = vi.fn<(input: { patch: unknown }) => Promise<unknown>>();

beforeEach(() => {
  server.salaryRequired = false;
  server.customFields = stored;
  server.extraFields = [];
  list.mockReset().mockResolvedValue(ok([listed]));
  create.mockReset().mockResolvedValue(ok({ id: "one" }));
  update.mockReset().mockResolvedValue(ok({}));
  localStorage.clear();
});

afterEach(cleanup);

const sdk = {
  tickets: {
    list,
    create,
    update,
    get: async () =>
      ok({
        ticket: { ...listed, customFields: server.customFields },
        template: incident(server.salaryRequired).currentTemplate,
      }),
    history: answer(events),
  },
  ticketDiscussions: { list: answer([]) },
  ticketTypes: { list: async () => ok([incident(server.salaryRequired)]) },
  accountSettings: { get: answer(settingsIn("UTC")) },
  language: {
    schema: answer({
      revision: "1",
      fields: ["updatedAt", "title", "salary", "team"].map((path) => ({
        path,
        reference: `object.${path}`,
        valueType: "STRING",
        nullable: false,
        sortable: true,
        operators: [],
      })),
    }),
  },
};

interface Decisions {
  denied?: readonly string[];
  loading?: boolean;
}

/** Renders a screen under decisions that a test can change while it is open. */
function show(screen: ReactNode, decisions: Decisions = {}) {
  function Providers({ denied, loading }: Decisions) {
    return (
      <FeatureTestProvider sdk={sdk}>
        <DecidedUi denied={denied ?? []} loading={loading ?? false}>
          {screen}
        </DecidedUi>
      </FeatureTestProvider>
    );
  }

  const view = render(<Providers {...decisions} />);

  return { decide: (next: Decisions) => view.rerender(<Providers {...next} />) };
}

const screens = ["create", "detail", "edit", "history", "filter", "sort"] as const;
type Screen = (typeof screens)[number];

const member = (screen: Screen, key = "salary") => `tickets.${screen}.custom-fields.${key}`;
const button = (name: string, options?: { exact: boolean }) => page.getByRole("button", { name, ...options });
const input = (name: string, options?: { exact: boolean }) => page.getByLabelText(name, options);

async function chooseType() {
  await userEvent.click(input("Ticket type"));
  await userEvent.click(page.getByRole("option", { name: "Incident" }));
}

async function openHistory() {
  await userEvent.click(page.getByRole("tab", { name: "History" }));
  await userEvent.click(page.getByRole("button", { name: /jane/ }));
}

async function filterBy(expression: string) {
  await userEvent.click(button("Filter"));
  await userEvent.click(page.getByRole("tab", { name: "Expression" }));
  await userEvent.fill(input("Filter expression"), expression);
  await userEvent.click(button("Apply filters"));
  // The panel closes once the screen uses what was applied.
  await expect.element(button("Apply filters", { exact: false })).not.toBeInTheDocument();
}

/** Sorts by the path instead of the default order. */
async function sortBy(path: string) {
  await userEvent.click(button("Sort"));
  await userEvent.click(input("Sort field 1"));
  await userEvent.click(page.getByRole("option", { name: `${path} · STRING` }));
  await userEvent.click(button("Apply sorting"));
  // The panel closes once the screen uses what was applied.
  await expect.element(button("Apply sorting", { exact: false })).not.toBeInTheDocument();
}

const sent = () => list.mock.lastCall?.[0] ?? {};
const notice = () => page.getByText("A filter or sort that uses a field you cannot see is not applied.");

/** Opens a screen and reports whether it shows or uses the `salary` Field. */
const checks: Record<Screen, { open: ReactNode; uses: () => Promise<boolean> }> = {
  create: {
    open: <CreateTicket />,
    uses: async () => {
      await chooseType();
      await expect.element(input("team")).toBeVisible();

      return input("salary", { exact: false }).query() !== null;
    },
  },
  detail: {
    open: <TicketDetail id="one" />,
    uses: async () => {
      await expect.element(page.getByText("team")).toBeVisible();

      return page.getByText("salary").query() !== null;
    },
  },
  edit: {
    open: <TicketDetail id="one" />,
    uses: async () => {
      await userEvent.click(button("Edit ticket"));
      await expect.element(input("team")).toBeVisible();

      return input("salary", { exact: false }).query() !== null;
    },
  },
  history: {
    open: <TicketDetail id="one" />,
    uses: async () => {
      await openHistory();
      await expect.element(page.getByText("Desk")).toBeVisible();

      return page.getByRole("heading", { name: "salary", exact: false }).query() !== null;
    },
  },
  filter: {
    open: <Tickets userId="ada" />,
    uses: async () => {
      await expect.element(page.getByRole("link", { name: "VPN is down" })).toBeVisible();
      await filterBy("object.salary > 1");
      await expect.poll(() => list.mock.calls.length).toBeGreaterThan(0);
      await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();

      return sent()["expression"] === "object.salary > 1";
    },
  },
  sort: {
    open: <Tickets userId="ada" />,
    uses: async () => {
      await userEvent.click(button("Sort"));
      await userEvent.click(input("Sort field 1"));
      await expect.element(page.getByRole("option", { name: "team · STRING" })).toBeVisible();

      return page.getByRole("option", { name: "salary · STRING", exact: false }).query() !== null;
    },
  },
};

test.each(screens)(
  "a custom Field is decided for the %s screen on its own",
  {
    tags: [Features.Access, Features.Audit, Features.Search, Features.TicketFields, Features.Tickets, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-FR-0022"], testcase: ["ACCESS-TC-0208:U6MQvkLl"] },
  },
  async (screen) => {
    const others = screens.filter((other) => other !== screen).map((other) => member(other));
    show(checks[screen].open, { denied: others });
    expect(await checks[screen].uses()).toBe(true);
    cleanup();

    list.mockClear();
    show(checks[screen].open, { denied: [member(screen)] });
    expect(await checks[screen].uses()).toBe(false);
  },
);

test.each(screens)(
  "a Field that is hidden on all six screens is hidden on the %s one, and no other Field is",
  {
    tags: [Features.Access, Features.Audit, Features.Search, Features.TicketFields, Features.Tickets, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-FR-0022"], testcase: ["ACCESS-TC-0208:U6MQvkLl"] },
  },
  async (screen) => {
    // Each check also waits for the other Field of the screen, so hiding more than `salary` would fail it.
    show(checks[screen].open, { denied: screens.map((other) => member(other)) });

    expect(await checks[screen].uses()).toBe(false);
  },
);

test(
  "history shows neither the values nor the name of a hidden Field",
  {
    tags: [Features.Access, Features.Audit, Features.Search, Features.TicketFields, Features.Tickets, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-FR-0022"], testcase: ["ACCESS-TC-0209:hFcUZhzb"] },
  },
  async () => {
    show(<TicketDetail id="one" />, { denied: [member("history")] });
    await openHistory();

    await expect.element(page.getByText("Changes: 1", { exact: false })).toBeVisible();
    await expect.element(page.getByRole("heading", { name: "team" })).toBeVisible();
    await expect.element(page.getByRole("heading", { name: "salary", exact: false })).not.toBeInTheDocument();

    for (const value of ["4100", "5200"]) {
      await expect.element(page.getByText(value, { exact: false })).not.toBeInTheDocument();
    }
  },
);

test(
  "saving with a hidden Field sends nothing for it",
  {
    tags: [Features.Access, Features.Audit, Features.Search, Features.TicketFields, Features.Tickets, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-FR-0022"], testcase: ["ACCESS-TC-0210:Mx157Tzz"] },
  },
  async () => {
    server.salaryRequired = true;
    show(<TicketDetail id="one" />, { denied: [member("edit")] });
    await userEvent.click(button("Edit ticket"));
    await userEvent.fill(input("Title"), "VPN is slow");
    await userEvent.click(button("Save changes"));

    await expect.poll(() => update.mock.calls.length).toBe(1);
    expect(update.mock.calls[0]?.[0].patch).toEqual({ title: "VPN is slow" });
  },
);

test(
  "saving keeps the stored 0, No, several options and date and time of hidden Fields",
  {
    tags: [Features.Access, Features.Audit, Features.Search, Features.TicketFields, Features.Tickets, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-FR-0022"], testcase: ["ACCESS-TC-0210:Mx157Tzz"] },
  },
  async () => {
    server.extraFields = kept;

    server.customFields = {
      ...stored,
      count: 0,
      urgent: false,
      areas: ["lan", "wan"],
      due: "2026-12-24T09:30:15.123456Z",
    };

    const hidden = ["salary", ...kept.map(({ key }) => key)].map((key) => member("edit", key));
    show(<TicketDetail id="one" />, { denied: hidden });
    await userEvent.click(button("Edit ticket"));
    await userEvent.fill(input("team"), "Desk");
    await userEvent.click(button("Save changes"));

    // A key that is left out keeps its stored value, and `null` would clear it.
    await expect.poll(() => update.mock.calls.length).toBe(1);
    expect(update.mock.calls[0]?.[0].patch).toEqual({ customFields: { team: "Desk" } });
  },
);

test(
  "a Field that becomes hidden after a value was typed is not sent",
  {
    tags: [Features.Access, Features.Audit, Features.Search, Features.TicketFields, Features.Tickets, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-FR-0022", "AUTHORIZATION-BR-0039"], testcase: ["ACCESS-TC-0211:H4HCpzsB"] },
  },
  async () => {
    const screen = show(<CreateTicket />);
    await chooseType();
    await userEvent.fill(input("Title"), "New laptop");
    await userEvent.fill(input("Status"), "Open");
    await userEvent.fill(input("salary"), "4100");
    screen.decide({ denied: [member("create")] });
    await expect.element(input("salary", { exact: false })).not.toBeInTheDocument();
    await userEvent.click(button("Create ticket"));

    await expect.poll(() => create.mock.calls.length).toBe(1);
    expect(create.mock.calls[0]?.[0]).toMatchObject({ customFields: {} });
    expect(JSON.stringify(create.mock.calls[0]?.[0])).not.toContain("salary");
  },
);

const blocked = () => page.getByText("A required field of this ticket is hidden from you.", { exact: false });

const required = {
  meta: { requirement: ["AUTHORIZATION-FR-0022"], testcase: ["ACCESS-TC-0212:S7LHvpDy"] },
};

test(
  "a hidden required Field blocks creating and says why",
  {
    ...required,
    tags: [Features.Access, Features.Audit, Features.Search, Features.TicketFields, Features.Tickets, Browsers.Fine],
  },
  async () => {
    server.salaryRequired = true;
    show(<CreateTicket />, { denied: [member("create")] });
    await chooseType();

    await expect.element(blocked()).toBeVisible();
    await expect.element(button("Create ticket")).toBeDisabled();
  },
);

test(
  "a hidden optional Field does not block creating",
  {
    ...required,
    tags: [Features.Access, Features.Audit, Features.Search, Features.TicketFields, Features.Tickets, Browsers.Fine],
  },
  async () => {
    show(<CreateTicket />, { denied: [member("create")] });
    await chooseType();

    await expect.element(button("Create ticket")).toBeEnabled();
    await expect.element(blocked()).not.toBeInTheDocument();
  },
);

test(
  "a hidden required Field without a value blocks editing and says why",
  {
    ...required,
    tags: [Features.Access, Features.Audit, Features.Search, Features.TicketFields, Features.Tickets, Browsers.Fine],
  },
  async () => {
    server.salaryRequired = true;
    server.customFields = { team: "Network" };
    show(<TicketDetail id="one" />, { denied: [member("edit")] });
    await userEvent.click(button("Edit ticket"));

    await expect.element(blocked()).toBeVisible();
    await expect.element(button("Save changes")).toBeDisabled();
  },
);

const leftOut = {
  meta: { requirement: ["AUTHORIZATION-FR-0022", "AUTHORIZATION-BR-0039"], testcase: ["ACCESS-TC-0213:kRypFsit"] },
};

const link = (name: string, options?: { exact: boolean }) => page.getByRole("link", { name, ...options });

/** Gives a filtered or sorted list a Ticket of its own, so that the screen tells which list it shows. */
function answerByQuery() {
  list.mockImplementation(async ({ expression, sorts }) =>
    ok([expression || sorts ? { ...listed, id: "two", title: "Salary review" } : listed]),
  );
}

// The list from before the filter or sort may still be at hand, so showing it need not read it again.
test(
  "a filter applied earlier on a Field that is now hidden is left out",
  {
    ...leftOut,
    tags: [Features.Access, Features.Audit, Features.Search, Features.TicketFields, Features.Tickets, Browsers.Fine],
  },
  async () => {
    answerByQuery();
    const screen = show(<Tickets userId="ada" />);
    await filterBy('object . salary > 1 && object.title != "object.team"');
    await expect.element(link("Salary review")).toBeVisible();

    list.mockClear();
    screen.decide({ denied: [member("filter")] });

    await expect.element(notice()).toBeVisible();
    await expect.element(link("VPN is down")).toBeVisible();
    await expect.element(link("Salary review", { exact: false })).not.toBeInTheDocument();
    expect(list.mock.calls.filter(([input]) => input["expression"])).toEqual([]);
    await expect.element(button("Filter")).toBeVisible();
  },
);

test(
  "a sort applied earlier on a Field that is now hidden is left out",
  {
    ...leftOut,
    tags: [Features.Access, Features.Audit, Features.Search, Features.TicketFields, Features.Tickets, Browsers.Fine],
  },
  async () => {
    answerByQuery();
    const screen = show(<Tickets userId="ada" />);
    await sortBy("salary");
    await expect.element(link("Salary review")).toBeVisible();

    list.mockClear();
    screen.decide({ denied: [member("sort")] });

    await expect.element(notice()).toBeVisible();
    await expect.element(link("VPN is down")).toBeVisible();
    await expect.element(link("Salary review", { exact: false })).not.toBeInTheDocument();
    expect(list.mock.calls.filter(([input]) => input["sorts"])).toEqual([]);
    await expect.element(button("Sort")).toBeVisible();
  },
);

test(
  "the list is not read again before the decisions about its filter are known",
  {
    ...leftOut,
    tags: [Features.Access, Features.Audit, Features.Search, Features.TicketFields, Features.Tickets, Browsers.Fine],
  },
  async () => {
    const screen = show(<Tickets userId="ada" />);
    await filterBy("object.salary > 1");
    await expect.poll(() => sent()["expression"]).toBeDefined();

    list.mockClear();
    screen.decide({ loading: true });
    await expect.element(page.getByRole("link", { name: "VPN is down" })).not.toBeInTheDocument();

    expect(list).not.toHaveBeenCalled();
  },
);

test(
  "the actions and sections of a Ticket follow their resources",
  {
    tags: [Features.Access, Features.Audit, Features.Search, Features.TicketFields, Features.Tickets, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-FR-0022"], testcase: ["ACCESS-TC-0204:y_QJUgA2"] },
  },
  async () => {
    const screen = show(<TicketDetail id="one" />, {
      denied: ["tickets.detail.actions.edit", "tickets.detail.history", "tickets.detail.actions.create-discussion"],
    });

    await expect.element(page.getByRole("tab", { name: "Discussions" })).toBeVisible();
    await expect.element(page.getByRole("tab", { name: "History", exact: false })).not.toBeInTheDocument();
    await expect.element(button("Edit ticket", { exact: false })).not.toBeInTheDocument();
    await expect.element(button("New discussion", { exact: false })).not.toBeInTheDocument();

    screen.decide({ denied: ["tickets.detail.discussions"] });

    await expect.element(page.getByRole("tab", { name: "History" })).toBeVisible();
    await expect.element(page.getByRole("tab", { name: "Discussions", exact: false })).not.toBeInTheDocument();
    await expect.element(page.getByRole("region", { name: "History", exact: false }).first()).toBeVisible();

    screen.decide({ denied: ["tickets.detail.discussions", "tickets.detail.history"] });

    await expect.element(page.getByRole("tab")).not.toBeInTheDocument();
  },
);

test(
  "the list offers to create a Ticket only to a User who may",
  {
    tags: [Features.Access, Features.Audit, Features.Search, Features.TicketFields, Features.Tickets, Browsers.Fine],
    meta: { requirement: ["AUTHORIZATION-FR-0022"], testcase: ["ACCESS-TC-0204:y_QJUgA2"] },
  },
  async () => {
    const screen = show(<Tickets userId="ada" />);
    const link = page.getByRole("link", { name: "Create ticket" });
    await expect.element(link).toBeVisible();

    screen.decide({ denied: ["tickets.actions.create"] });

    await expect.element(link).not.toBeInTheDocument();
  },
);
