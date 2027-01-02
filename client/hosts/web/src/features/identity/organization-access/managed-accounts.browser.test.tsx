import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { WorkOrganizationContext } from "#/internal/runtime/organization/work-organization.ts";
import { DecidedUi } from "#/test/AllowedUi.tsx";
import "#/test/application-styles.ts";
import { FeatureTestProvider } from "#/test/FeatureTestProvider.tsx";
import { AccessPlaceContext } from "../access-resource/access-place.ts";
import { OrganizationPeople } from "./OrganizationPeople.tsx";
import { PersonAccess } from "./PersonAccess.tsx";
import { Browsers, Features } from "../../../../../../test/tags";

const push = vi.hoisted(() => {
  // next/link reads build-time variables that only the Next.js compiler replaces.
  Object.assign(globalThis, { process: { env: {} } });

  return vi.fn();
});

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("#/internal/runtime/session/session-recovery.ts", () => ({ useSessionRecovery: () => () => false }));

afterEach(cleanup);

const acme = "11111111-1111-4111-8111-111111111111";

const ok = (data: unknown) => ({
  ok: true,
  value: {
    success: true,
    data,
    meta: {
      pagination: {
        offset: { currentPage: 1, pageSize: 20, totalItems: Array.isArray(data) ? data.length : 0, totalPages: 1 },
      },
    },
  },
});

const current = { id: "r", startDate: "2000-01-01", state: "CURRENT", version: 0 };
const managed = (status: string, email: string) => ({ status, emails: [email] });

/** One person per state: managed without a record, managed and a member, and not managed. */
const people = [
  {
    userId: "ada",
    username: "ada.l",
    displayName: "Ada Lovelace",
    engagements: [],
    managedAccount: managed("DISABLED", "ada@acme.example"),
  },
  {
    userId: "alan",
    username: "alan.t",
    displayName: "Alan Turing",
    membership: "CURRENT",
    engagements: [],
    managedAccount: managed("ACTIVE", "alan@acme.example"),
  },
  { userId: "grace", username: "grace.h", displayName: "Grace Hopper", membership: "CURRENT", engagements: [] },
];

const records: Record<string, object> = {
  ada: { ...people[0], memberships: [], engagements: [] },
  alan: { ...people[1], memberships: [current], engagements: [] },
  grace: { ...people[2], memberships: [current], engagements: [] },
};

function open(id?: string, readOnly = false) {
  const nothing = { assigned: [], inherited: [] };

  const sdk = {
    organizationPeople: {
      list: async () => ok(people),
      get: async ({ userId }: { userId: string }) => ok(records[userId]),
    },
    grants: { get: async () => ok({ userId: id, groups: nothing, roles: nothing }), list: async () => ok([]) },
    users: { get: async () => ({ ok: false, status: 403 }) },
  };

  render(
    <FeatureTestProvider sdk={sdk}>
      <DecidedUi>
        <WorkOrganizationContext value={{ key: "acme" } as never}>
          <AccessPlaceContext value={{ organizationId: acme, readOnly }}>
            {id ? <PersonAccess id={id} userId="me" /> : <OrganizationPeople mayFindPeople />}
          </AccessPlaceContext>
        </WorkOrganizationContext>
      </DecidedUi>
    </FeatureTestProvider>,
  );
}

const row = (name: string) => page.getByRole("row", { name: new RegExp(name) });

const meta = (testcase: string) => ({ requirement: ["USER-UI-0008"], testcase: [testcase] });
const fine = { tags: [Features.People, Features.Organizations, Browsers.Fine] };

test(
  "the list and the page show a managed account with its emails, its status and the Managed account label",
  { ...fine, meta: meta("MANAGING-ORGANIZATION-TC-0030:h91JWsV6") },
  async () => {
    open();
    await expect.element(row("Ada Lovelace")).toMatchTextContent("ada@acme.example");
    await expect.element(row("Ada Lovelace")).toMatchTextContent("DISABLED");
    await expect.element(row("Ada Lovelace")).toMatchTextContent("Managed account");
    await expect.element(row("Alan Turing")).toMatchTextContent("alan@acme.example");
    await expect.element(row("Alan Turing")).not.toMatchTextContent("ACTIVE");
    await expect.element(row("Alan Turing")).not.toMatchTextContent("Managed account");
    await expect.element(row("Grace Hopper")).not.toMatchTextContent("Managed account");
    await expect.element(row("Grace Hopper")).not.toMatchTextContent("@");
    cleanup();

    open("ada");
    await expect.element(page.getByText("ada@acme.example")).toBeVisible();
    await expect.element(page.getByText("DISABLED")).toBeVisible();

    await expect
      .element(page.getByText("Memberships and engagements can be changed only while the account is active."))
      .toBeVisible();

    await expect.element(page.getByText("Managed account")).toBeVisible();
    cleanup();

    open("alan");
    await expect.element(page.getByText("alan@acme.example")).toBeVisible();
    await expect.element(page.getByText("Managed account")).not.toBeInTheDocument();
    cleanup();

    open("grace");
    await expect.element(page.getByRole("region", { name: "Membership" })).toBeVisible();
    await expect.element(page.getByText("Managed account")).not.toBeInTheDocument();
  },
);

test(
  "on a narrow screen the list shows a managed account as the table does and tapping the name opens it",
  {
    tags: [Features.People, Features.Organizations, Browsers.Touch],
    meta: meta("MANAGING-ORGANIZATION-TC-0031:rq02Wm8i"),
  },
  async () => {
    await page.viewport(390, 844);
    open();

    for (const text of ["ada@acme.example", "DISABLED", "Managed account"]) {
      // The table is rendered too and is hidden on a narrow screen.
      await expect
        .poll(() =>
          page
            .getByText(text)
            .elements()
            .filter((item) => item.checkVisibility()),
        )
        .toHaveLength(1);
    }

    const link = page.getByRole("link", { name: "Ada Lovelace" });
    await expect.element(link).toHaveAttribute("href", "/org/acme/members/ada");
    // The page of the test runner must not be left, so the tap is observed and then held back.
    const tapped = vi.fn((event: Event) => event.preventDefault());
    link.element().addEventListener("click", tapped);
    await userEvent.click(link);
    expect(tapped).toHaveBeenCalled();
  },
);

test(
  "an archived Organization lists and opens the accounts that it manages and offers no action on them",
  { ...fine, meta: meta("MANAGING-ORGANIZATION-TC-0032:GgkCwN09") },
  async () => {
    open(undefined, true);
    await expect.element(page.getByRole("link", { name: "Ada Lovelace" })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Add person" })).not.toBeInTheDocument();
    cleanup();

    open("ada", true);
    await expect.element(page.getByText("Managed account")).toBeVisible();
    await expect.element(page.getByRole("region", { name: "Membership" })).toBeVisible();
    expect(page.getByRole("button").elements()).toEqual([]);
  },
);
