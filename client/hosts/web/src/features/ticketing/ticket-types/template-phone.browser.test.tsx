import type { RegisteredField, TemplateVersion } from "@taskmigo/protocol";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { AllowedUi } from "#/test/AllowedUi.tsx";
import "#/test/application-styles.ts";
import { FeatureTestProvider } from "#/test/FeatureTestProvider.tsx";
import { animationsEnd } from "#/test/search-server.ts";
import { settingsIn } from "#/test/time-zones.ts";
import { TicketTemplateActivation } from "./TicketTemplateActivation.tsx";
import { TicketTemplateHistory } from "./TicketTemplateHistory.tsx";
import { Browsers, Features } from "../../../../../../test/tags";

vi.mock("#/internal/runtime/session/session-recovery.ts", () => ({ useSessionRecovery: () => () => false }));

afterEach(cleanup);

const ok = (data: unknown) => ({ ok: true, value: { success: true, data, meta: {} } });

const registry: RegisteredField[] = Array.from({ length: 12 }, (_, index) => ({
  id: `field${index + 1}`,
  key: `field${index + 1}`,
  labels: { en: `Field ${index + 1}` },
  dataType: "STRING",
  status: "ACTIVE",
  publishedOptions: [],
}));

const version = (number: number, label: string) =>
  ({
    id: `v${number}`,
    version: number,
    status: number === 2 ? "ACTIVE" : "SUPERSEDED",
    activatedAt: `2026-1${number}-01T00:00:00Z`,
    fields: [
      { fieldId: "f", key: "summary", dataType: "STRING", labels: { en: label }, required: false, constraints: {} },
    ],
  }) as unknown as TemplateVersion;

const emptyVersion = { id: "v1", version: 1, status: "ACTIVE", fields: [] } as unknown as TemplateVersion;

const accountSettings = { get: async () => ok(settingsIn("UTC")) };

async function onPhone() {
  const { innerWidth, innerHeight } = globalThis;
  await page.viewport(390, 844);

  return () => page.viewport(innerWidth, innerHeight);
}

/** Whether all of the element is inside the window, with room for a fraction of a pixel. */
function isInWindow(element: Element) {
  const { top, bottom, left, right } = element.getBoundingClientRect();

  return top >= -0.5 && left >= -0.5 && bottom <= window.innerHeight + 0.5 && right <= window.innerWidth + 0.5;
}

const button = (name: string) => page.getByRole("button", { name });
const review = page.getByRole("dialog", { name: "Review changes" });

const leavers = [
  { control: "Keep editing", leave: () => userEvent.click(review.getByRole("button", { name: "Keep editing" })) },
  { control: "Close", leave: () => userEvent.click(review.getByRole("button", { name: "Close" })) },
  {
    control: "the page outside it",
    leave: () =>
      userEvent.click(document.querySelector('[data-slot="sheet-overlay"]')!, { position: { x: 10, y: 10 } }),
  },
];

test.each(leavers)(
  "on a phone, the review scrolls to its last change with its actions in view, and $control sends nothing",
  {
    tags: [Features.TicketFields, Features.TicketTypes, Browsers.Touch],
    meta: { requirement: ["TICKET-FIELD-UI-0001"], testcase: ["TICKET-ADMINISTRATION-TC-0007:gS-4AYJU"] },
  },
  async ({ leave }) => {
    const restore = await onPhone();

    try {
      const createTemplate = vi.fn();

      const sdk = {
        ticketTypes: { createTemplate },
        ticketFields: { list: async () => ok(registry) },
        accountSettings,
      };

      render(
        <FeatureTestProvider sdk={sdk}>
          <AllowedUi>
            <TicketTemplateActivation
              ticketTypeId="t1"
              initial={emptyVersion}
              onCancel={vi.fn()}
              onActivated={vi.fn()}
            />
          </AllowedUi>
        </FeatureTestProvider>,
      );

      await userEvent.click(button("Add field"));
      const picker = page.getByRole("dialog", { name: "Add fields" });
      await expect.element(picker.getByRole("checkbox", { name: /Field 12/ })).toBeInTheDocument();
      await animationsEnd();

      for (const { key } of registry) {
        await userEvent.click(picker.getByRole("checkbox", { name: new RegExp(`${key} · `) }));
      }

      await userEvent.click(picker.getByRole("button", { name: "Add 12 fields" }));
      await expect.element(picker).not.toBeInTheDocument();
      await userEvent.click(button("Review changes"));
      await expect.element(review).toBeVisible();
      await animationsEnd();

      const last = [...review.element().querySelectorAll("li")].at(-1)!;
      const keep = review.getByRole("button", { name: "Keep editing" }).element();
      const activate = review.getByRole("button", { name: "Activate version 2" }).element();
      expect(last.textContent).toContain("field12");
      expect(isInWindow(last)).toBe(false);

      last.scrollIntoView({ block: "end" });

      expect(isInWindow(last)).toBe(true);
      expect(isInWindow(keep)).toBe(true);
      expect(isInWindow(activate)).toBe(true);
      expect(last.getBoundingClientRect().bottom).toBeLessThanOrEqual(keep.getBoundingClientRect().top + 0.5);

      await leave();

      await expect.element(review).not.toBeInTheDocument();
      await expect.element(page.getByText("12 added · 0 modified · 0 removed")).toBeInTheDocument();
      expect(createTemplate).not.toHaveBeenCalled();
    } finally {
      await restore();
    }
  },
);

test(
  "on a compact screen, a tapped version shows its details beneath the history",
  {
    tags: [Features.TicketFields, Features.TicketTypes, Browsers.Touch],
    meta: { requirement: ["TICKET-FIELD-UI-0001"], testcase: ["TICKET-ADMINISTRATION-TC-0009:0U1kCB2R"] },
  },
  async () => {
    const restore = await onPhone();

    try {
      const versions = [version(1, "Old label"), version(2, "New label")];

      const sdk = {
        ticketTypes: {
          listTemplates: async () => ok(versions),
          getTemplate: async ({ templateVersionId }: { templateVersionId: string }) =>
            ok(versions.find(({ id }) => id === templateVersionId)),
        },
        accountSettings,
      };

      render(
        <FeatureTestProvider sdk={sdk}>
          <AllowedUi>
            <TicketTemplateHistory ticketTypeId="t1" />
          </AllowedUi>
        </FeatureTestProvider>,
      );

      const details = page.getByRole("region", { name: "Template details" });
      await expect.element(details.getByText("New label")).toBeVisible();

      await userEvent.click(button("View version 1"));

      await expect.element(details.getByText("Old label")).toBeVisible();
      const history = page.getByRole("complementary", { name: "Version history" }).element();

      expect(details.element().getBoundingClientRect().top).toBeGreaterThanOrEqual(
        history.getBoundingClientRect().bottom - 0.5,
      );
    } finally {
      await restore();
    }
  },
);
