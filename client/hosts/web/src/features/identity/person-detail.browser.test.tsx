import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { AllowedUi } from "#/test/AllowedUi.tsx";
import "#/test/application-styles.ts";
import { FeatureTestProvider } from "#/test/FeatureTestProvider.tsx";
import { PersonDetail } from "./PersonDetail.tsx";
import { Browsers, Features } from "../../../../../test/tags";

// next/link reads build-time variables that only the Next.js compiler replaces.
vi.hoisted(() => Object.assign(globalThis, { process: { env: {} } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

afterEach(cleanup);

const nothing = { assigned: [], inherited: [] };
const ada = { id: "ada-id", username: "ada", displayName: "Ada Lovelace", status: "ACTIVE" };

const ok = (data: unknown) => ({ ok: true, value: { success: true, data, meta: {} } });

function open(access: object = {}, statements: object[] = []) {
  const users = {
    get: async () => ok({ ...ada, groups: nothing, roles: nothing, ...access }),
    passwordPermission: async () => ({ ok: false, status: 403 }),
    effectiveStatements: async () => ok({ statements }),
  };

  render(
    <FeatureTestProvider sdk={{ users }}>
      <AllowedUi>
        <PersonDetail id="ada-id" userId="grace" />
      </AllowedUi>
    </FeatureTestProvider>,
  );
}

const entry = (id: string, displayName: string) => ({ id, code: id, displayName });

/** The name and state of each entry in the list of access. */
const listed = () =>
  Array.from(document.querySelectorAll<HTMLElement>("li[data-state]"), (row) => [
    row.querySelector("span[title]")?.getAttribute("title"),
    row.dataset["state"],
  ]);

const kindTab = (label: string) => page.getByRole("tab", { name: new RegExp(`^${label}, `) });

test(
  "the search, the kind and the inherited switch show exactly the matching entries",
  {
    tags: [Features.People, Browsers.Fine],
    meta: { requirement: ["USER-UI-0003"], testcase: ["PEOPLE-TC-0254:ypREbyud"] },
  },
  async () => {
    const engineering = entry("engineering", "Engineering");
    const reviewer = entry("reviewer", "Reviewer");
    const source = (kind: string, { id, displayName }: ReturnType<typeof entry>) => [{ kind, id, displayName }];

    open({
      groups: {
        assigned: [engineering, entry("support", "Support")],
        inherited: [{ ...entry("everyone", "Everyone"), via: source("GROUP", engineering) }],
      },
      roles: {
        assigned: [reviewer],
        inherited: [
          { ...entry("developer", "Developer"), via: source("GROUP", engineering) },
          { ...entry("on-call", "Engineer on call"), via: source("ROLE", reviewer) },
        ],
      },
    });

    const search = page.getByRole("searchbox", { name: "Search groups and roles" });
    const inherited = page.getByText("Show inherited");

    const assigned = [
      ["Engineering", "assigned"],
      ["Support", "assigned"],
      ["Reviewer", "assigned"],
    ];

    await expect.element(search).toBeVisible();

    expect(listed()).toEqual([
      ...assigned,
      ["Everyone", "inherited"],
      ["Developer", "inherited"],
      ["Engineer on call", "inherited"],
    ]);

    await userEvent.fill(search, "eng");

    await expect.poll(listed).toEqual([
      ["Engineering", "assigned"],
      ["Engineer on call", "inherited"],
    ]);

    await userEvent.click(kindTab("Roles"));
    await expect.poll(listed).toEqual([["Engineer on call", "inherited"]]);
    await userEvent.click(inherited);
    await expect.element(page.getByText("No matches")).toBeVisible();
    expect(listed()).toEqual([]);
    await userEvent.fill(search, "");
    await expect.poll(listed).toEqual([["Reviewer", "assigned"]]);
    await userEvent.click(kindTab("All"));
    await expect.poll(listed).toEqual(assigned);
    await userEvent.click(inherited);
    await userEvent.click(kindTab("Groups"));

    await expect.poll(listed).toEqual([
      ["Engineering", "assigned"],
      ["Support", "assigned"],
      ["Everyone", "inherited"],
    ]);
  },
);

test(
  "on a narrow screen each Effective Statement shows its whole code and description",
  {
    tags: [Features.Access, Features.People, Browsers.Touch],
    meta: { requirement: ["USER-UI-0004"], testcase: ["PEOPLE-TC-0255:kTjSftCh"] },
  },
  async () => {
    await page.viewport(390, 844);
    const code = "ticket_" + "management_".repeat(15) + "allow";

    const description =
      "Allows reading, changing and deleting every Ticket of the projects that the person works in, " +
      "including_those_named_by_a_very_long_identifier_without_any_space_in_it_at_all.";

    open({}, [
      { code, description },
      { code: "user_read_allow", description: "Allows reading Users." },
    ]);

    await userEvent.click(page.getByRole("button", { name: "Effective Statements" }));
    const region = page.getByRole("region", { name: "Effective Statements" });
    await expect.element(region.getByRole("listitem").first()).toBeVisible();

    for (const text of [code, description, "user_read_allow", "Allows reading Users."]) {
      const shown = region.getByRole("listitem").getByText(text, { exact: true }).element();

      for (let parent: Element | null = shown; parent; parent = parent.parentElement) {
        expect(parent.scrollWidth).toBeLessThanOrEqual(parent.clientWidth);
      }

      expect(shown.getBoundingClientRect().right).toBeLessThanOrEqual(window.innerWidth);
    }
  },
);
