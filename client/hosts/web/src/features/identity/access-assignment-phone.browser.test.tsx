import { cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { WorkOrganizationContext } from "#/internal/runtime/organization/work-organization.ts";
import { AllowedUi } from "#/test/AllowedUi.tsx";
import "#/test/application-styles.ts";
import { FeatureTestProvider } from "#/test/FeatureTestProvider.tsx";
import { animationsEnd, searchServer } from "#/test/search-server.ts";
import { AccessPlaceContext } from "./access-resource/access-place.ts";
import { AccessResourceList } from "./access-resource/AccessResourceList.tsx";
import { CreateAccessResource } from "./access-resource/CreateAccessResource.tsx";
import { EditAccessResource } from "./access-resource/EditAccessResource.tsx";
import { PersonAccess } from "./organization-access/PersonAccess.tsx";
import { Browsers, Features } from "../../../../../test/tags";

// next/link reads build-time variables that only the Next.js compiler replaces.
vi.hoisted(() => Object.assign(globalThis, { process: { env: {} } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("#/internal/runtime/session/session-recovery.ts", () => ({ useSessionRecovery: () => () => false }));

beforeEach(async () => page.viewport(390, 844));
afterEach(cleanup);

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

const ruleCode = (index: number) => `statement_rule_${String(index).padStart(2, "0")}`;

/** 12 Statements on 2 pages of the picker. */
const catalog = Array.from({ length: 12 }, (_, index) => ({
  id: `id-${index}`,
  code: ruleCode(index),
  description: `Rule ${index}`,
  effect: "ALLOW",
}));

const statements = () => searchServer(catalog, ({ code }) => code);

function open(children: ReactNode, sdk: object) {
  render(
    <FeatureTestProvider sdk={sdk}>
      <AllowedUi>{children}</AllowedUi>
    </FeatureTestProvider>,
  );
}

const dialog = page.getByRole("dialog");
const entry = (code: string) => dialog.getByRole("listitem").filter({ hasText: code });

/** The name and state of each entry that the form lists. */
const listed = () =>
  Array.from(document.querySelectorAll<HTMLElement>("li[data-state]"), (row) => [
    row.querySelector("span[title]")?.getAttribute("title"),
    row.dataset["state"],
  ]);

async function openPicker() {
  await userEvent.click(page.getByRole("button", { name: "Add statements" }));
  await expect.element(entry(ruleCode(0))).toBeVisible();
  await animationsEnd();
}

test(
  "the entries tapped on two pages and under a search are exactly what Done returns to the form",
  {
    tags: [Features.Access, Features.People, Browsers.Touch],
    meta: {
      requirement: ["AUTHORIZATION-UI-0002", "USER-UI-0001"],
      testcase: ["ACCESS-ASSIGNMENT-TC-0005:FJ_r8A6q"],
    },
  },
  async () => {
    const server = statements();
    open(<CreateAccessResource kind="roles" />, { statements: { list: server.list }, roles: {} });
    await openPicker();

    await userEvent.click(entry(ruleCode(1)));
    await userEvent.click(page.getByRole("button", { name: "Go to next page" }));
    await expect.element(entry(ruleCode(11))).toBeVisible();
    await userEvent.click(entry(ruleCode(11)));
    await userEvent.click(entry(ruleCode(10)));
    await userEvent.click(entry(ruleCode(10)));
    await userEvent.fill(dialog.getByRole("searchbox"), "rule_05");
    await expect.element(entry(ruleCode(11))).not.toBeInTheDocument();
    await expect.element(entry(ruleCode(5))).toBeVisible();
    await userEvent.click(entry(ruleCode(5)));
    await userEvent.click(dialog.getByRole("button", { name: "Done" }));

    await expect.element(dialog).not.toBeInTheDocument();

    await expect.poll(listed).toEqual([
      [ruleCode(1), "assigned"],
      [ruleCode(11), "assigned"],
      [ruleCode(5), "assigned"],
    ]);
  },
);

test(
  "Cancel and the close button of a picker leave the assignments of the form as they were",
  {
    tags: [Features.Access, Features.People, Browsers.Touch],
    meta: { requirement: ["AUTHORIZATION-UI-0002"], testcase: ["ACCESS-ASSIGNMENT-TC-0006:3Rr8tG80"] },
  },
  async () => {
    const role = {
      code: "support",
      displayName: "Support",
      description: "",
      managed: false,
      roles: { assigned: [], inherited: [] },
      statements: { assigned: [catalog[0]], inherited: [] },
    };

    open(<EditAccessResource kind="roles" id="support" />, {
      statements: { list: statements().list },
      roles: { get: async () => ok(role) },
    });

    const before = [[ruleCode(0), "assigned"]];

    for (const leave of ["Cancel", "Close"]) {
      await expect.poll(listed).toEqual(before);
      await openPicker();
      await userEvent.click(entry(ruleCode(0)));
      await userEvent.click(entry(ruleCode(1)));
      await userEvent.click(entry(ruleCode(2)));
      await expect.element(dialog.getByText("2 selected")).toBeVisible();

      await userEvent.click(dialog.getByRole("button", { name: leave }));

      await expect.element(dialog).not.toBeInTheDocument();
      expect(listed()).toEqual(before);
    }
  },
);

const selectBox = (name: string) => page.getByRole("checkbox", { name: `Select ${name}` });

test(
  "tapping the checkbox of a Role selects only that Role, and Delete names exactly the selected ones",
  {
    tags: [Features.Access, Browsers.Touch],
    meta: { requirement: ["AUTHORIZATION-UI-0002"], testcase: ["ACCESS-TC-0282:IyuWPVWg"] },
  },
  async () => {
    const rows = ["Reader", "Support", "Auditor"].map((name) => ({
      id: name.toLowerCase(),
      code: name.toLowerCase(),
      displayName: name,
    }));

    const followed = vi.fn();

    const stay = (event: Event) => {
      if ((event.target as Element).closest("a")) {
        event.preventDefault();
        followed();
      }
    };

    document.addEventListener("click", stay, { capture: true });

    try {
      open(<AccessResourceList kind="roles" />, { roles: { list: async () => ok(rows) } });

      await userEvent.click(selectBox("Reader"));
      await userEvent.click(selectBox("Auditor"));

      await expect.element(selectBox("Reader")).toBeChecked();
      await expect.element(selectBox("Auditor")).toBeChecked();
      await expect.element(selectBox("Support")).not.toBeChecked();
      await expect.element(page.getByText("2 selected")).toBeVisible();
      expect(followed).not.toHaveBeenCalled();

      await userEvent.click(page.getByRole("button", { name: "Delete", exact: true }));

      const confirmation = page.getByRole("alertdialog");
      await expect.element(confirmation).toBeVisible();

      expect(
        confirmation
          .getByRole("list", { name: "Roles to delete" })
          .getByRole("listitem")
          .elements()
          .map((item) => item.textContent),
      ).toEqual(["Reader", "Auditor"]);
    } finally {
      document.removeEventListener("click", stay, { capture: true });
    }
  },
);

/** Whether the whole control is inside the window, after scrolling to it up or down. */
function expectInWindow(element: Element) {
  element.scrollIntoView({ block: "nearest" });
  const { left, right, top, bottom } = element.getBoundingClientRect();
  expect(left).toBeGreaterThanOrEqual(0);
  expect(right).toBeLessThanOrEqual(window.innerWidth);
  expect(top).toBeGreaterThanOrEqual(0);
  expect(bottom).toBeLessThanOrEqual(window.innerHeight);

  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    expect(parent.scrollLeft).toBe(0);
  }
}

test(
  "a Role with a long name is removed from a person and brought back with Undo by tapping",
  {
    tags: [Features.Access, Features.Organizations, Browsers.Touch],
    meta: { requirement: ["AUTHORIZATION-UI-0006"], testcase: ["ACCESS-ASSIGNMENT-TC-0008:mQ7zjE_v"] },
  },
  async () => {
    const organizationId = "11111111-1111-4111-8111-111111111111";
    const name = "Regional customer support escalation reviewer for enterprise accounts in Europe and Africa";

    const held = {
      userId: "ada",
      groups: { assigned: [], inherited: [] },
      roles: { assigned: [{ id: "reviewer", code: "reviewer", displayName: name }], inherited: [] },
    };

    open(
      <WorkOrganizationContext value={{ id: organizationId, key: "acme", readOnly: false }}>
        <AccessPlaceContext value={{ organizationId, readOnly: false }}>
          <PersonAccess id="ada" userId="me" />
        </AccessPlaceContext>
      </WorkOrganizationContext>,
      {
        grants: {
          get: async () => ok(held),
          list: async () => ok([{ userId: "ada", username: "ada.l", displayName: "Ada Lovelace" }]),
        },
        organizationPeople: { get: async () => ({ ok: false, status: 403 }) },
      },
    );

    const remove = page.getByRole("button", { name: `Remove ${name}` });
    await expect.element(remove).toBeVisible();
    expectInWindow(remove.element());
    await userEvent.click(remove);
    expect(listed()).toEqual([[name, "removed"]]);

    const undo = page.getByRole("button", { name: "Undo" });
    await expect.element(undo).toBeVisible();
    expectInWindow(undo.element());
    await userEvent.click(undo);

    await expect.poll(listed).toEqual([[name, "assigned"]]);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
  },
);
