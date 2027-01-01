import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SDKProvider } from "@taskmigo/sdk-react";
import { DialogScope } from "@taskmigo/ui/Dialogs";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, onTestFinished, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { DecidedUi } from "#/test/AllowedUi.tsx";
import { IntlTestProvider } from "#/test/IntlTestProvider.tsx";
import { AccessPlaceContext } from "../../identity/access-resource/access-place.ts";
import { OrganizationDirectory } from "./OrganizationDirectory.tsx";
import { Browsers, Features } from "../../../../../../test/tags";

vi.hoisted(() => {
  // next/link reads build-time variables that only the Next.js compiler replaces.
  Object.assign(globalThis, { process: { env: {} } });
});

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }) }));
vi.mock("#/internal/runtime/session/session-recovery.ts", () => ({ useSessionRecovery: () => () => false }));

afterEach(cleanup);

const acme = "11111111-1111-4111-8111-111111111111";
const globex = "22222222-2222-4222-8222-222222222222";

const top = { id: acme, key: "acme", name: "Acme", archived: false };
const below = { id: "below", key: "below", name: "Acme Labs", archived: false };
const gone = { id: "gone", key: "gone", name: "Old Unit", archived: true };

const ok = (data: unknown[], total = data.length) => ({
  ok: true,
  value: {
    success: true,
    data,
    meta: { pagination: { offset: { currentPage: 1, pageSize: 20, totalItems: total, totalPages: 1 } } },
  },
});

const person = (name: string, more: object = {}) => ({
  userId: name,
  username: name.toLowerCase().replaceAll(" ", "."),
  displayName: name,
  direct: true,
  relationships: [{ type: "MEMBERSHIP", organizations: [top], represents: [], direct: true }],
  ...more,
});

const ada = person("Ada Lovelace");

const grace = person("Grace Hopper", {
  direct: false,
  relationships: [
    { type: "CONTRACTOR", organizations: [below], represents: [], direct: false },
    { type: "PROJECT_MEMBER", project: gone, organizations: [below, gone], represents: [below], direct: false },
  ],
});

const shared = {
  id: "shared",
  key: "SHR",
  name: "Shared work",
  archived: true,
  organizations: [
    { organization: top, role: "OWNER", direct: true },
    { organization: below, role: "CONTRIBUTOR", direct: false },
  ],
};

type Input = {
  includeDescendants: boolean;
  page?: number;
  search?: string;
  sourceOrganizationId?: string;
  relationship?: string;
  accessScope: { organizationId: string };
};

function directory(
  answers: {
    people?: (input: Input) => Promise<unknown>;
    projects?: (input: Input) => Promise<unknown>;
    sources?: (input: Input) => Promise<unknown>;
  } = {},
) {
  return {
    organizationDirectory: {
      sources: vi.fn(answers.sources ?? (async () => ok([top, below]))),
      people: vi.fn(answers.people ?? (async () => ok([ada]))),
      projects: vi.fn(answers.projects ?? (async () => ok([shared]))),
    },
  };
}

const client = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

function screen(sdk: object, organizationId: string, queries: QueryClient) {
  return (
    <IntlTestProvider>
      <DecidedUi>
        <QueryClientProvider client={queries}>
          <SDKProvider sdk={sdk as never}>
            <AccessPlaceContext value={{ organizationId, readOnly: false }}>
              <DialogScope>
                <OrganizationDirectory />
              </DialogScope>
            </AccessPlaceContext>
          </SDKProvider>
        </QueryClientProvider>
      </DecidedUi>
    </IntlTestProvider>
  );
}

const open = (sdk: object, organizationId = acme, queries = client()) => render(screen(sdk, organizationId, queries));

const includeBelow = () => page.getByRole("switch", { name: "Include organizations below" });
const search = () => page.getByLabelText("Search by name or username");
const text = (value: string) => page.getByText(value, { exact: false }).first();
const never = () => new Promise<never>(() => {});
const next = () => userEvent.click(page.getByRole("button", { name: /next/i }).first());

test(
  "the directory offers nothing that changes anything",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: {
      requirement: ["WORKSPACE-UI-0013"],
      testcase: ["WORKSPACE-TC-0354:RtJI7gtR"],
    },
  },
  async () => {
    open(directory());
    await expect.element(text("Ada Lovelace")).toBeVisible();
    await expect.element(page.getByRole("button", { name: /add|edit|remove|delete|save/i })).not.toBeInTheDocument();
    await expect.element(page.getByRole("link")).not.toBeInTheDocument();

    await userEvent.click(page.getByRole("tab", { name: "Projects" }));
    await expect.element(text("Shared work")).toBeVisible();
    await expect.element(page.getByRole("button", { name: /add|edit|remove|delete|save/i })).not.toBeInTheDocument();
    await expect.element(page.getByRole("link")).not.toBeInTheDocument();
  },
);

test(
  "results of another switch setting, view, Organization or User are never shown while the answer is awaited",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["WORKSPACE-UI-0013"], testcase: ["WORKSPACE-TC-0355:_9vHrTg-"] },
  },
  async () => {
    const late = Promise.withResolvers<unknown>();

    const sdk = directory({
      people: (input) => {
        if (!input.includeDescendants) {
          return Promise.resolve(ok([ada]));
        }

        return late.promise;
      },
    });

    const queries = client();
    const shown = open(sdk, acme, queries);
    await expect.element(text("Ada Lovelace")).toBeVisible();

    await userEvent.click(includeBelow());
    await expect.element(page.getByText("Ada Lovelace")).not.toBeInTheDocument();

    await userEvent.click(includeBelow());
    await expect.element(text("Ada Lovelace")).toBeVisible();
    late.resolve(ok([grace]));
    await new Promise((resolve) => setTimeout(resolve, 100));
    await expect.element(page.getByText("Grace Hopper")).not.toBeInTheDocument();

    // The other view shows nothing of the people while its own answer is awaited.
    shown.rerender(screen(directory({ projects: never }), acme, queries));
    await userEvent.click(page.getByRole("tab", { name: "Projects" }));
    await expect.element(page.getByText("Ada Lovelace").first()).not.toBeVisible();

    shown.rerender(screen(directory({ people: never, sources: never }), globex, queries));
    await expect.element(page.getByText("Ada Lovelace")).not.toBeInTheDocument();
    await expect.element(page.getByText("Acme Labs")).not.toBeInTheDocument();
    shown.unmount();

    // Signing in again takes longer than the client keeps what no screen shows. The next User gets the same client.
    await expect
      .poll(() =>
        queries
          .getQueryCache()
          .getAll()
          .filter((query) => query.state.data),
      )
      .toEqual([]);

    const signedInAgain = open(directory({ people: never, sources: never }), acme, queries);
    await expect.element(page.getByRole("heading", { name: "Directory" })).toBeVisible();
    await expect.element(page.getByText("Ada Lovelace")).not.toBeInTheDocument();
    signedInAgain.unmount();

    // The hierarchy changes while no page shows the directory. Opening it again never shows what it held before.
    const beforeTheMove = open(directory({ people: async () => ok([ada]) }), acme, queries);
    await expect.element(text("Ada Lovelace")).toBeVisible();
    beforeTheMove.unmount();

    await expect
      .poll(() =>
        queries
          .getQueryCache()
          .getAll()
          .filter((query) => query.state.data),
      )
      .toEqual([]);

    const moved = Promise.withResolvers<unknown>();
    open(directory({ people: () => moved.promise }), acme, queries);
    await expect.element(page.getByRole("heading", { name: "Directory" })).toBeVisible();
    await expect.element(page.getByText("Ada Lovelace")).not.toBeInTheDocument();
    moved.resolve(ok([grace]));
    await expect.element(text("Grace Hopper")).toBeVisible();
    await expect.element(page.getByText("Ada Lovelace")).not.toBeInTheDocument();
  },
);

test(
  "the switch is off at first, and every choice shows the new number on the first page",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["WORKSPACE-UI-0013"], testcase: ["WORKSPACE-TC-0356:b786VLNV"] },
  },
  async () => {
    const sdk = directory({
      people: async (input) => ok([ada], input.includeDescendants ? 45 : 25),
      projects: async () => ok([shared], 31),
    });

    const asked = () => sdk.organizationDirectory.people.mock.lastCall?.[0];

    open(sdk);
    await expect.element(includeBelow()).not.toBeChecked();
    await expect.element(text("25")).toBeVisible();
    expect(asked()).toMatchObject({ includeDescendants: false, page: 1 });

    await next();
    await expect.poll(asked).toMatchObject({ page: 2 });
    await userEvent.click(includeBelow());
    await expect.element(text("45")).toBeVisible();
    expect(asked()).toMatchObject({ includeDescendants: true, page: 1 });

    await next();
    await expect.poll(asked).toMatchObject({ page: 2 });
    await userEvent.fill(search(), "ada");
    await expect.poll(asked).toMatchObject({ search: "ada", page: 1 });

    await next();
    await expect.poll(asked).toMatchObject({ page: 2 });
    await userEvent.click(page.getByRole("combobox", { name: "Organization" }));
    await userEvent.click(page.getByRole("option", { name: "Acme Labs" }));
    await expect.poll(asked).toMatchObject({ sourceOrganizationId: "below", page: 1 });

    await next();
    await expect.poll(asked).toMatchObject({ page: 2 });
    await userEvent.click(page.getByRole("combobox", { name: "Relationship" }));
    await userEvent.click(page.getByRole("option", { name: "Contractor" }));
    await expect.poll(asked).toMatchObject({ relationship: "CONTRACTOR", page: 1 });

    await userEvent.click(page.getByRole("tab", { name: "Projects" }));
    await expect.element(text("31")).toBeVisible();
    expect(sdk.organizationDirectory.projects.mock.lastCall?.[0]).toMatchObject({ page: 1 });
  },
);

test(
  "a person has Direct or Indirect and every relationship, and a Project its Organizations with their roles",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["WORKSPACE-UI-0013"], testcase: ["WORKSPACE-TC-0357:PFCP8VmK"] },
  },
  async () => {
    open(directory({ people: async () => ok([ada, grace]) }));

    const ofAda = page.getByRole("row", { name: /Ada Lovelace/ });
    await expect.element(ofAda).toMatchTextContent("DirectMemberAcme");
    const ofGrace = page.getByRole("row", { name: /Grace Hopper/ });
    await expect.element(ofGrace).toMatchTextContent("Indirect");
    await expect.element(ofGrace).toMatchTextContent("ContractorAcme Labs");

    await expect
      .element(ofGrace)
      .toMatchTextContent("Project memberProject: Old UnitArchivedthroughAcme Labs · RepresentsOld Unit · Archived");

    await userEvent.click(page.getByRole("tab", { name: "Projects" }));
    const project = page.getByRole("row", { name: /Shared work/ });
    await expect.element(project).toMatchTextContent("Shared workSHRArchivedAcme · OwnerAcme Labs · Contributor");
  },
);

test(
  "loading, no result and a failure with a retry are told apart",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["WORKSPACE-UI-0013"], testcase: ["WORKSPACE-TC-0358:pm64xT53"] },
  },
  async () => {
    open(directory({ people: never }));
    await expect.element(page.getByRole("heading", { name: "Directory" })).toBeVisible();
    await expect.element(page.getByText("Nobody to show.")).not.toBeInTheDocument();
    cleanup();

    open(directory({ people: async () => ok([]) }));
    await expect.element(text("Nobody to show.")).toBeVisible();
    await userEvent.fill(search(), "zed");
    await expect.element(text("Nothing matches.")).toBeVisible();
    cleanup();

    let failing = false;

    const sdk = directory({
      people: async (input) => (failing || input.includeDescendants ? { ok: false, status: 500 } : ok([ada], 25)),
    });

    open(sdk);
    await expect.element(text("Ada Lovelace")).toBeVisible();
    failing = true;
    await userEvent.click(includeBelow());
    await expect.element(page.getByRole("button", { name: /try again|retry/i })).toBeVisible();
    await expect.element(page.getByText("Ada Lovelace")).not.toBeInTheDocument();
    await expect.element(page.getByText("25", { exact: false })).not.toBeInTheDocument();
    await expect.element(page.getByText("Nobody to show.")).not.toBeInTheDocument();

    failing = false;
    await userEvent.click(includeBelow());
    await expect.element(text("Ada Lovelace")).toBeVisible();
  },
);

test(
  "a workspace with only the default Organization shows its people and Projects",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Fine],
    meta: { requirement: ["WORKSPACE-FR-0006", "WORKSPACE-UI-0013"], testcase: ["WORKSPACE-TC-0360:-lOQTnKU"] },
  },
  async () => {
    const only = { id: acme, key: "default", name: "Default", archived: false };

    open(
      directory({
        sources: async () => ok([only]),
        people: async () =>
          ok([
            person("Ada Lovelace", {
              relationships: [{ type: "MEMBERSHIP", organizations: [only], represents: [], direct: true }],
            }),
          ]),
        projects: async () => ok([{ ...shared, organizations: [{ organization: only, role: "OWNER", direct: true }] }]),
      }),
    );

    await expect.element(page.getByRole("row", { name: /Ada Lovelace/ })).toMatchTextContent("DirectMemberDefault");
    await userEvent.click(page.getByRole("tab", { name: "Projects" }));
    await expect.element(page.getByRole("row", { name: /Shared work/ })).toMatchTextContent("Default · Owner");
  },
);

async function onPhone() {
  const { innerWidth, innerHeight } = globalThis;
  onTestFinished(() => page.viewport(innerWidth, innerHeight));
  await page.viewport(390, 844);
}

/** The entry of a narrow screen that names this person or Project. */
const entry = (name: string) => page.getByRole("listitem").filter({ hasText: name });

test(
  "on a narrow screen, each person and Project of the directory shows what the table shows",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Touch],
    meta: { requirement: ["WORKSPACE-UI-0013"], testcase: ["ORGANIZATION-ACCESS-TC-0001:_OX7bwrg"] },
  },
  async () => {
    const withArchived = {
      ...shared,
      organizations: [...shared.organizations, { organization: gone, role: "CONTRIBUTOR", direct: false }],
    };

    await onPhone();
    open(directory({ people: async () => ok([ada, grace]), projects: async () => ok([withArchived]) }));

    await expect.element(entry("Ada Lovelace")).toMatchTextContent("DirectMemberAcme");
    const ofGrace = entry("Grace Hopper");
    await expect.element(ofGrace).toMatchTextContent("Indirect");
    await expect.element(ofGrace).toMatchTextContent("ContractorAcme Labs");

    await expect
      .element(ofGrace)
      .toMatchTextContent("Project memberProject: Old UnitArchivedthroughAcme Labs · RepresentsOld Unit · Archived");

    await userEvent.click(page.getByRole("tab", { name: "Projects" }));

    await expect
      .element(entry("Shared work"))
      .toMatchTextContent("Shared workSHRArchivedAcme · OwnerAcme Labs · ContributorOld Unit · Contributor · Archived");
  },
);

test(
  "with taps on a narrow screen, the switch, the view, the choices and the page change the results and their number",
  {
    tags: [Features.Access, Features.Organizations, Features.People, Browsers.Touch],
    meta: { requirement: ["WORKSPACE-UI-0013"], testcase: ["ORGANIZATION-ACCESS-TC-0002:X-ewkuTc"] },
  },
  async () => {
    const sdk = directory({
      people: async (input) => {
        if (input.relationship) {
          return ok([grace], 31);
        }

        if (input.sourceOrganizationId) {
          return ok([grace], 13);
        }

        if (input.page === 2) {
          return ok([grace], 45);
        }

        return ok([ada], input.includeDescendants ? 45 : 25);
      },
      projects: async () => ok([shared], 71),
    });

    const asked = () => sdk.organizationDirectory.people.mock.lastCall?.[0];

    await onPhone();
    open(sdk);
    await expect.element(text("of 25")).toBeVisible();

    await userEvent.click(includeBelow());
    await expect.element(text("of 45")).toBeVisible();
    await next();
    await expect.poll(asked).toMatchObject({ includeDescendants: true, page: 2 });
    await expect.element(entry("Grace Hopper")).toBeVisible();

    await userEvent.click(page.getByRole("combobox", { name: "Organization" }));
    await userEvent.click(page.getByRole("option", { name: "Acme Labs" }));
    await expect.element(text("of 13")).toBeVisible();
    await expect.element(entry("Grace Hopper")).toBeVisible();
    expect(asked()).toMatchObject({ sourceOrganizationId: "below", page: 1 });

    await userEvent.click(page.getByRole("combobox", { name: "Relationship" }));
    await userEvent.click(page.getByRole("option", { name: "Contractor" }));
    await expect.element(text("of 31")).toBeVisible();
    expect(asked()).toMatchObject({ relationship: "CONTRACTOR", page: 1 });

    await userEvent.click(page.getByRole("tab", { name: "Projects" }));
    await expect.element(text("of 71")).toBeVisible();
    await expect.element(entry("Shared work")).toBeVisible();
  },
);
