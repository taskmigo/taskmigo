import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { PlaygroundDraft, PlaygroundInput } from "@taskmigo/protocol";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { AllowedUi } from "#/test/AllowedUi.tsx";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { fields, operations } from "./playground-fixtures.ts";
import { StatementPlayground } from "./StatementPlayground.tsx";
import { Browsers, Features } from "../../../../../../test/tags";

afterEach(cleanup);

const part = (id: string, label: string, context: string) => ({ id, label, context });

const ok = <Data,>(data: Data) => ({ ok: true, value: { success: true, data } });
const role = { id: "r1", name: "Administrator" };
const standard = { id: "00000000-0000-5000-8000-000000000001", key: "default", name: "Default", status: "ACTIVE" };
const acme = { id: "11111111-1111-4111-8111-111111111111", key: "acme", name: "Acme", status: "ACTIVE" };
const old = { id: "33333333-3333-4333-8333-333333333333", key: "old", name: "Old", status: "ARCHIVED" };

const allowUpdate = {
  id: "s1",
  code: "ticket_update",
  description: "Allows updates.",
  effect: "ALLOW",
  scope: "OBJECT",
  target: { api: { method: "PATCH", path: ".*" } },
  policy: "true",
};

/** A server where everyone may update Tickets, and the draft refuses critical ones and those without a severity. */
async function run({ draft, inputs }: { draft?: PlaygroundDraft; inputs: PlaygroundInput[] }) {
  const draftError = draft?.policy.includes("==") ? undefined : "The condition is not complete";
  const tested = draft && !draftError;

  return ok({
    draftError,
    statements: [allowUpdate],
    results: inputs.map(({ object }) => {
      const severity = object?.["severity"];
      const blocks = tested && (severity === null || severity === "critical");
      const evaluation = { comparesAbsent: false, sources: [] };

      return {
        problems: [],
        principal: { id: "0198b1c2-0000-7000-8000-000000000001", username: "linh.tran" },
        current: { allowed: true, decidedIn: "OBJECT" },
        ...(tested && { withDraft: { allowed: !blocks, decidedIn: "OBJECT" }, draftReach: "EVALUATED" }),
        objectEvaluated: true,
        statements: [
          {
            ...evaluation,
            statementId: "s1",
            outcome: "ALLOWS",
            decidesCurrent: true,
            decidesWithDraft: tested && !blocks,
            sources: [
              { role, groups: [] },
              { role, groups: [{ id: "g1", name: "Operations" }] },
            ],
          },
          ...(tested
            ? [
                {
                  ...evaluation,
                  outcome: blocks ? "DENIES" : "DOES_NOT_MATCH",
                  comparesAbsent: severity === null,
                  decidesCurrent: false,
                  decidesWithDraft: blocks,
                },
              ]
            : []),
        ],
      };
    }),
  });
}

const ticketTypeId = "0198b1c2-0000-7000-8000-0000000000b1";
const versionId = "0198b1c2-0000-7000-8000-0000000000c1";

/** One stored Ticket whose Type is one of many. */
const ticketing = {
  tickets: {
    list: async () => ok([{ id: "t-7", title: "VPN is down", status: "Open" }]),
    get: async () =>
      ok({
        ticket: { id: "t-7", title: "VPN is down", status: "Open", ticketTypeId, customFields: { severity: "low" } },
        template: { id: versionId, version: 2, fields: [] },
      }),
  },
  ticketTypes: {
    list: vi.fn(async () =>
      ok([{ id: ticketTypeId, key: "incident", name: "Incident" }, ...["a", "b", "c"].map((id) => ({ id, name: id }))]),
    ),
    listTemplates: vi.fn(async (_request: { id: string }) => ok([{ id: versionId, version: 2, status: "ACTIVE" }])),
    getTemplate: vi.fn(async () => ok({ fields: [] })),
  },
};

function open(overrides = {}) {
  const statementPlayground = {
    operations: vi.fn(async (_input: { organizationId?: string }, _options: object) => ok({ operations })),
    run: vi.fn(run),
    createStatement: vi.fn(async () => ok({ id: "s2" })),
  };

  const sdk = {
    statementPlayground,
    ticketFields: { list: async () => ok(fields) },
    ticketTypes: { list: async () => ok([]) },
    users: { list: async () => ok([]) },
    organizations: { available: async () => ok([standard, acme, old]) },
    ...overrides,
  } as never;

  render(
    <IntlTestProvider>
      <AllowedUi>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <SDKProvider sdk={sdk}>
            <DialogScope>
              <StatementPlayground />
            </DialogScope>
          </SDKProvider>
        </QueryClientProvider>
      </AllowedUi>
    </IntlTestProvider>,
  );

  return statementPlayground;
}

const input = (severity: string) =>
  `{"user": "linh.tran", "request": "PATCH /api/v0/tickets/t-42", "object": {"severity": ${severity}}}`;

const row = (name: string) => page.getByRole("row", { name: new RegExp(name) });

async function expectResult(name: string) {
  await userEvent.click(page.getByRole("combobox", { name: "Expected" }));
  await userEvent.click(page.getByRole("option", { name }));
}

/** Clears the document with keys first: `fill` over several lines loses the text in Firefox. */
async function writeInput(name: string, source: string) {
  const editor = page.getByRole("textbox", { name: "JSON of " + name });
  await userEvent.click(editor);
  await userEvent.keyboard("{ControlOrMeta>}a{/ControlOrMeta}{Backspace}");
  await userEvent.fill(editor, source);
}

/**
 * A Deny on critical Tickets with one input. Pass the JSON that the test needs instead of writing a second one over it,
 * which takes about a second in WebKit.
 */
async function writeDraft(policy = 'object.severity == "critical"', source = input('"critical"')) {
  await userEvent.fill(page.getByRole("textbox", { name: "API path" }), "/api/v0/tickets/.*");
  await userEvent.click(page.getByRole("combobox", { name: "Method" }));
  await userEvent.click(page.getByRole("option", { name: "PATCH" }));
  await userEvent.fill(page.getByRole("textbox", { name: "Condition" }), policy);
  await writeInput("Input 1", source);
}

const runAll = () => userEvent.click(page.getByRole("button", { name: "Run all" }));

/** A server that lists one part of work for an Organization and one part for the Instance. */
const partsOfBothScopes = async ({ organizationId }: { organizationId?: string }) =>
  ok({
    manifestVersion: "v1",
    families: [],
    resources: organizationId
      ? [part("tickets.page", "Tickets page", "work")]
      : [part("people.page", "People page", "instance")],
  });

describe(
  "[#651] Statement playground",
  {
    tags: [Features.Access, Features.Organizations, Browsers.Fine],
    meta: {
      requirement: ["AUTHORIZATION-FR-0010", "AUTHORIZATION-UI-0003"],
    },
    // #651: these scenarios have many steps, and WebKit needs several times longer for them on a busy machine.
    timeout: 30_000,
  },
  () => {
    test(
      "runs every input and compares each with its expected result",
      { meta: { testcase: ["ACCESS-TC-0065:KOvGr-Fs"] } },
      async () => {
        const api = open();
        await writeDraft();
        await expectResult("Not allowed");
        await userEvent.click(page.getByRole("button", { name: "Add input" }));
        await userEvent.fill(page.getByRole("textbox", { name: "Name" }), "Low severity");
        await writeInput("Low severity", input('"low"'));
        await expectResult("Not allowed");
        await runAll();

        await expect.element(row("Input 1")).toHaveTextContent("Input 1AllowedNot allowedNot allowed");
        await expect.element(row("Input 1").getByLabelText("As expected")).toBeVisible();
        await expect.element(row("Low severity")).toHaveTextContent("Low severityAllowedAllowedNot allowedWrong");
        await expect.element(page.getByText("2 inputs, 1 not as expected")).toBeVisible();

        expect(api.run).toHaveBeenCalledExactlyOnceWith({
          draft: {
            effect: "deny",
            scope: "object",
            method: "PATCH",
            path: "/api/v0/tickets/.*",
            policy: 'object.severity == "critical"',
            appliesTo: { kind: "organization", organizationId: standard.id },
          },
          inputs: ["critical", "low"].map((severity) => ({
            user: "linh.tran",
            method: "PATCH",
            path: "/api/v0/tickets/t-42",
            object: { severity },
            organizationId: standard.id,
          })),
        });
      },
    );

    test(
      "tests and creates a Statement for another Organization with its own Fields",
      { meta: { testcase: ["ACCESS-TC-0156:b_MUuMlf", "ACCESS-TC-0167:GeRIO6fL"] } },
      async () => {
        const listFields = vi.fn(async (_input: { organizationId: string }) => ok(fields));
        const api = open({ ticketFields: { list: listFields } });
        const place = page.getByRole("combobox", { name: "Applies to" });
        await userEvent.click(place);

        const choices = page.getByRole("option");
        await expect.element(choices.first()).toBeVisible();

        expect(choices.elements().map(({ textContent }) => textContent)).toEqual([
          "Only Default",
          "Only Acme",
          "This Instance",
          "Every Organization",
          "Every Project",
          "Everywhere",
        ]);

        await userEvent.click(page.getByRole("option", { name: "Only Acme" }));
        await expect.element(page.getByText("Requests are tested in Acme.")).toBeVisible();
        await writeDraft();
        await userEvent.click(page.getByRole("button", { name: "Add input" }));
        await writeInput("Input 2", '{"user": "linh.tran", "request": "GET /api/v0/users"}');
        await runAll();

        await expect.element(page.getByRole("heading", { name: "Result: Input 2" })).toBeVisible();

        // People belong to the Instance, so that request cannot name an Organization.
        expect(api.run.mock.lastCall?.[0]).toMatchObject({
          draft: { appliesTo: { kind: "organization", organizationId: acme.id } },
          inputs: [{ organizationId: acme.id }, expect.not.objectContaining({ organizationId: expect.anything() })],
        });

        expect(api.operations).toHaveBeenLastCalledWith({ organizationId: acme.id }, expect.anything());
        expect(listFields.mock.lastCall?.[0]).toEqual({ organizationId: acme.id });

        await userEvent.click(place);
        await userEvent.click(page.getByRole("option", { name: "Everywhere" }));
        await expect.element(page.getByText(/Requests are tested in/)).not.toBeInTheDocument();
        await runAll();
        await expect.poll(() => api.run.mock.calls.length).toBe(2);
        expect(api.run.mock.lastCall?.[0].draft?.appliesTo).toEqual({ kind: "everywhere" });
        expect(JSON.stringify(api.run.mock.lastCall?.[0].inputs)).not.toContain("organizationId");
      },
    );

    test(
      "decides a part of work in the Organization of the draft and a part of the Instance in the Instance",
      { meta: { testcase: ["ACCESS-TC-0269:ujQOF-OO"], requirement: ["AUTHORIZATION-FR-0021"] } },
      async () => {
        const listRoles = vi.fn(async (_input: { accessScope?: object; search?: string }, _options: object) => ok([]));

        open({
          uiAccess: { resources: partsOfBothScopes },
          roles: { list: listRoles },
          groups: { list: async () => ok([]) },
        });

        /** Types the start of a Role code of a made-up User who asks about the part, and returns where it was looked up. */
        const lookedUpIn = async (resource: string, typed: string) => {
          await writeInput(
            "Input 1",
            `{"resource": "${resource}", "user": {"username": "new", "groups": [], "roles": [""]}}`,
          );

          await userEvent.keyboard("{End}{ArrowLeft>4/}" + typed);
          await expect.poll(() => listRoles.mock.lastCall?.[0].search).toBe(typed);

          return listRoles.mock.lastCall?.[0].accessScope;
        };

        const place = page.getByRole("combobox", { name: "Applies to" });

        expect(await lookedUpIn("tickets.page", "a")).toEqual({ organizationId: standard.id });
        expect(await lookedUpIn("people.page", "b")).toBeUndefined();

        await userEvent.click(place);
        await userEvent.click(page.getByRole("option", { name: "Only Acme" }));
        expect(await lookedUpIn("tickets.page", "c")).toEqual({ organizationId: acme.id });
        expect(await lookedUpIn("people.page", "d")).toBeUndefined();

        await userEvent.click(place);
        await userEvent.click(page.getByRole("option", { name: "Everywhere" }));
        expect(await lookedUpIn("tickets.page", "e")).toEqual({ organizationId: standard.id });
      },
    );

    test(
      "lists the deciding Statement first and marked, and shows all about the one that is selected",
      { meta: { testcase: ["ACCESS-DIAGNOSTICS-TC-0001:Vvd9wPFL"] } },
      async () => {
        const api = open();
        const evaluation = { outcome: "ALLOWS", comparesAbsent: false, decidesWithDraft: false };

        // The server lists the Statement that did not decide first, and its code sorts first too.
        api.run.mockImplementation(async () =>
          ok({
            draftError: undefined,
            statements: [
              { ...allowUpdate, policy: 'object.severity == "critical"' },
              { ...allowUpdate, id: "s2", code: "ticket_call" },
            ],
            results: [
              {
                problems: [],
                principal: { id: "0198b1c2-0000-7000-8000-000000000001", username: "linh.tran" },
                current: { allowed: true, decidedIn: "OBJECT" },
                objectEvaluated: true,
                statements: [
                  { ...evaluation, statementId: "s2", decidesCurrent: false, sources: [] },
                  {
                    ...evaluation,
                    statementId: "s1",
                    decidesCurrent: true,
                    sources: [
                      { role, groups: [] },
                      { role, groups: [{ id: "g1", name: "Operations" }] },
                    ],
                  },
                ],
              },
            ],
          }),
        );

        await writeDraft();
        await runAll();

        const result = page.getByRole("region", { name: "Result: Input 1" });

        await expect
          .element(result.getByRole("row", { name: /ticket_update/ }))
          .toHaveTextContent("ticket_updateDecides the resultAllow2Allowed");

        await expect
          .element(result.getByRole("row", { name: /ticket_call/ }))
          .toHaveTextContent("ticket_callAllow0Allowed");

        expect(
          result
            .getByRole("button", { name: /^ticket_/ })
            .elements()
            .map(({ textContent }) => textContent),
        ).toEqual(["ticket_update", "ticket_call"]);

        await userEvent.click(page.getByRole("button", { name: "ticket_update" }));
        const dialog = page.getByRole("dialog", { name: "ticket_update" });
        await expect.element(dialog).toMatchTextContent("Allows updates.");
        await expect.element(dialog).toMatchTextContent('object.severity == "critical"');
        await expect.element(dialog.getByRole("row", { name: /^object\.severity / })).toMatchTextContent(/critical$/);
        await expect.element(dialog).toMatchTextContent("Received from (2)");
        await expect.element(dialog).toMatchTextContent("Role Administrator");
        await expect.element(dialog).toMatchTextContent("Assigned directly");
        await expect.element(dialog).toMatchTextContent("Group Operations");
      },
    );

    test("explains a result by its Statements and shows one of them in a dialog", async () => {
      open();
      await writeDraft();
      await runAll();

      await expect.element(page.getByRole("heading", { name: "Result: Input 1" })).toBeVisible();

      await expect
        .element(row("Draft Statement"))
        .toHaveTextContent("Draft StatementDecides the resultDeny0Not allowed");

      await userEvent.click(page.getByRole("button", { name: "ticket_update" }));
      const dialog = page.getByRole("dialog", { name: "ticket_update" });
      await expect.element(dialog).toMatchTextContent("Allows updates.");
      await expect.element(dialog).toMatchTextContent("Received from (2)");
      await expect.element(dialog).toMatchTextContent("Role Administrator");
      await expect.element(dialog).toMatchTextContent("Group Operations");
    });

    test("tests a User who does not exist and shows what the condition compared", async () => {
      const api = open();
      const madeUp = "00000000-0000-7000-8000-0000000000ff";

      await writeDraft(
        'object.severity == "critical" && object.createdBy == principal.id',
        `{"user": {"username": "new.hire", "roles": ["developer"]}, "request": "PATCH /api/v0/tickets/t-42", "object": {"severity": "low", "createdBy": "${madeUp}"}}`,
      );

      await expect
        .element(page.getByRole("textbox", { name: "JSON of Input 1" }))
        .toMatchTextContent(/new\.hire.*new\.hire/);

      await runAll();
      await userEvent.click(page.getByRole("button", { name: "Draft Statement" }));
      const dialog = page.getByRole("dialog", { name: "Draft Statement" });

      await expect.element(dialog.getByRole("row", { name: /^object\.severity / })).toMatchTextContent(/low$/);

      await expect
        .element(dialog.getByRole("row", { name: /^object\.createdBy / }))
        .toMatchTextContent("new.hire" + madeUp);

      await expect.element(dialog.getByRole("row", { name: /^principal\.id / })).toMatchTextContent(/linh\.tran/);

      expect(api.run).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          inputs: [
            expect.objectContaining({
              user: "new.hire",
              assumed: { id: madeUp, roles: ["developer"], groups: [] },
            }),
          ],
        }),
      );
    });

    test("fills an input from a Ticket for the same User, reading only the Type of that Ticket", async () => {
      open(ticketing);

      await writeInput(
        "Input 1",
        '{"user": {"username": "new.hire", "roles": ["developer"]}, "request": "GET /api/v0/tickets"}',
      );

      await userEvent.click(page.getByRole("button", { name: "Fill from a Ticket" }));
      await userEvent.click(page.getByRole("button", { name: /VPN is down/ }));

      const editor = page.getByRole("textbox", { name: "JSON of Input 1" });
      await expect.element(editor).toMatchTextContent('"title": "VPN is down"');
      await expect.element(editor).toMatchTextContent('"username": "new.hire"');
      await expect.element(editor).toMatchTextContent('"template": "incident@2"');
      await vi.waitFor(() => expect(ticketing.ticketTypes.getTemplate).toHaveBeenCalledOnce());

      expect(ticketing.ticketTypes.list).toHaveBeenCalledOnce();
      expect(ticketing.ticketTypes.listTemplates.mock.calls.map(([{ id }]) => id)).toEqual([ticketTypeId]);
    });

    test("a Ticket picked before the actions have loaded still fills the input, and the picker waits for it", async () => {
      const answer = Promise.withResolvers<ReturnType<typeof ok>>();
      const loadOperations = vi.fn(async () => answer.promise);
      open({ ...ticketing, statementPlayground: { operations: loadOperations } });

      await userEvent.click(page.getByRole("button", { name: "Fill from a Ticket" }));
      await userEvent.click(page.getByRole("button", { name: /VPN is down/ }));

      const picker = page.getByRole("dialog");
      await userEvent.keyboard("{Escape}");
      // Long enough for the closing animation.
      await new Promise((resolve) => setTimeout(resolve, 300));
      await expect.element(picker).toBeVisible();

      answer.resolve(ok({ operations }));
      await expect.element(picker).not.toBeInTheDocument();

      await expect
        .element(page.getByRole("textbox", { name: "JSON of Input 1" }))
        .toMatchTextContent('"title": "VPN is down"');

      expect(loadOperations).toHaveBeenCalledOnce();
    });

    test("tells why a Deny blocks a resource that has no value to compare", async () => {
      open();
      await writeDraft(undefined, input("null"));
      await runAll();

      await expect.element(page.getByText(/compares an attribute that has no value/)).toBeVisible();
    });

    test(
      "marks a result as outdated once the draft changes",
      { meta: { testcase: ["ACCESS-TC-0065:KOvGr-Fs"] } },
      async () => {
        open();
        await writeDraft();
        await runAll();
        await expect.element(page.getByRole("heading", { name: "Result: Input 1" })).toBeVisible();
        await expect.element(page.getByText("Changed since this run", { exact: false })).not.toBeInTheDocument();

        await userEvent.fill(page.getByRole("textbox", { name: "Condition" }), 'object.severity == "low"');
        await expect.element(page.getByText("Changed since this run")).toBeVisible();
      },
    );

    test("shows why a draft is refused, judges no expected result with it and does not create it", async () => {
      open();
      await writeDraft("object.severity");
      await expectResult("Not allowed");
      await runAll();

      await expect.element(page.getByText("The condition is not complete")).toBeVisible();
      await expect.element(row("Input 1")).toMatchTextContent(/^Input 1AllowedNot allowed$/);
      await expect.element(page.getByRole("button", { name: "Create Statement" })).toBeDisabled();
    });

    test("keeps an unreadable input out of the run and lists its problems by line", async () => {
      const api = open();
      await writeDraft(undefined, '{\n"user": 5,\n"request": "tickets"}');
      await runAll();

      await expect.element(row("Input 1")).toMatchTextContent("Not run");

      expect(
        page
          .getByRole("list", { name: "Problems in the JSON" })
          .getByRole("listitem")
          .elements()
          .map(({ textContent }) => textContent.slice(0, 6)),
      ).toEqual(["Line 2", "Line 3"]);

      expect(api.run).not.toHaveBeenCalled();

      await userEvent.click(page.getByRole("button", { name: "Add input" }));
      await expect.element(row("Input 2")).toMatchTextContent(/^Input 2$/);
    });

    test("creates the draft under a code", { meta: { testcase: ["ACCESS-TC-0156:b_MUuMlf"] } }, async () => {
      const api = open();
      await writeDraft();
      await userEvent.click(page.getByRole("button", { name: "Create Statement" }));
      const dialog = page.getByRole("dialog", { name: "Create Statement" });
      await expect.element(dialog).toMatchTextContent("it applies to nobody until it is assigned");
      await userEvent.fill(dialog.getByRole("textbox", { name: "Code" }), "ticket_critical_deny");
      await userEvent.click(dialog.getByRole("button", { name: "Create" }));

      await expect.element(page.getByText("Statement ticket_critical_deny was created.")).toBeVisible();

      expect(api.createStatement).toHaveBeenCalledExactlyOnceWith({
        code: "ticket_critical_deny",
        statement: expect.objectContaining({
          effect: "deny",
          policy: 'object.severity == "critical"',
          appliesTo: { kind: "organization", organizationId: standard.id },
        }),
      });
    });

    test(
      "tests a UI rule with an input that names a part",
      { meta: { requirement: ["AUTHORIZATION-FR-0021"] } },
      async () => {
        const resources = vi.fn(async ({ organizationId }: { organizationId?: string }) =>
          ok({
            manifestVersion: "v1",
            families: [],
            resources: organizationId
              ? [part("tickets.page", "Tickets page", "work")]
              : [part("people.page", "People page", "instance")],
          }),
        );

        const api = open({ uiAccess: { resources } });

        api.run.mockImplementation(async () =>
          ok({
            draftError: undefined,
            statements: [],
            results: [
              {
                problems: [],
                principal: { id: "0198b1c2-0000-7000-8000-000000000001", username: "ann" },
                current: { allowed: true, decidedIn: "UI" },
                withDraft: { allowed: false, decidedIn: "UI" },
                draftReach: "EVALUATED",
                objectEvaluated: false,
                statements: [
                  {
                    outcome: "DENIES",
                    comparesAbsent: false,
                    decidesCurrent: false,
                    decidesWithDraft: true,
                    sources: [],
                  },
                ],
              },
            ],
          }),
        );

        await userEvent.click(page.getByRole("combobox", { name: "Scope" }));
        await userEvent.click(page.getByRole("option", { name: "UI" }));
        await userEvent.click(page.getByRole("combobox", { name: "Part" }));
        await userEvent.click(page.getByRole("option", { name: "Tickets page · tickets.page" }));
        await userEvent.fill(page.getByRole("textbox", { name: "Condition" }), 'return principal.username == "ann";');
        await writeInput("Input 1", '{"user": "ann", "resource": "tickets.page"}');
        await runAll();

        await expect.element(row("Input 1")).toHaveTextContent("Input 1AllowedNot allowed");
        await expect.element(page.getByText("The input has no object", { exact: false })).not.toBeInTheDocument();

        expect(api.run).toHaveBeenCalledExactlyOnceWith({
          draft: {
            effect: "deny",
            scope: "ui",
            resource: "tickets.page",
            policy: 'return principal.username == "ann";',
            appliesTo: { kind: "organization", organizationId: standard.id },
          },
          inputs: [{ user: "ann", resource: "tickets.page", organizationId: standard.id }],
        });
      },
    );
  },
);
