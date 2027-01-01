import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";
import { AllowedUi } from "#/test/AllowedUi.tsx";
import { FeatureTestProvider } from "#/test/FeatureTestProvider.tsx";
import { settingsIn } from "#/test/time-zones.ts";
import "#/test/application-styles.ts";
import { TicketHistory } from "./TicketHistory.tsx";
import { Browsers, Features } from "../../../../../../test/tags";

// next/link reads build-time variables that only the Next.js compiler replaces.
vi.hoisted(() => Object.assign(globalThis, { process: { env: {} } }));

afterEach(cleanup);

const success = (data: unknown, meta: object = {}) => ({ ok: true, value: { success: true, data, meta } });

const event = (id: string, username: string, changes: object[]) => ({
  id,
  operation: "UPDATE",
  actor: { id, username, type: "USER" },
  occurredAt: "2026-12-24T09:30:00Z",
  changes,
});

const change = (field: string, before: unknown, after: unknown) => ({ field, before, after, sensitive: false });

function open(events: object[], totalPages = 1) {
  const sdk = {
    tickets: {
      history: async () => success(events, { pagination: { offset: { currentPage: 1, totalPages } } }),
    },
    accountSettings: { get: async () => success(settingsIn("UTC")) },
  };

  render(
    <FeatureTestProvider sdk={sdk}>
      <AllowedUi>
        <TicketHistory ticketId="one" fields={[]} />
      </AllowedUi>
    </FeatureTestProvider>,
  );
}

const meta = (testcase: string) => ({ requirement: ["TICKET-UI-0005"], testcase: [testcase] });

const eventOf = (username: string) => page.getByRole("button", { name: new RegExp(username) });

const lines = (changed: string) =>
  Array.from({ length: 20 }, (_, index) => (index === 9 ? changed : `line ${index + 1}`)).join("\n");

const fitsWindow = (element: Element) => {
  const box = element.getBoundingClientRect();

  return box.left >= 0 && box.right <= window.innerWidth;
};

test(
  "opening an event shows its changes and closes the event that was open",
  { tags: [Features.Tickets, Browsers.Fine], meta: meta("TICKET-ACTIVITY-TC-0001:7H7b4G1y") },
  async () => {
    open([
      event("e2", "grace", [change("status", "Open", "Resolved")]),
      event("e1", "ada", [change("title", "VPN is dwn", "VPN is down")]),
    ]);

    await userEvent.click(eventOf("grace"));
    await expect.element(page.getByText("Resolved", { exact: true })).toBeVisible();

    await userEvent.click(eventOf("ada"));

    await expect.element(page.getByText("VPN is down", { exact: true })).toBeVisible();
    await expect.element(eventOf("ada")).toHaveAttribute("aria-expanded", "true");
    await expect.element(eventOf("grace")).toHaveAttribute("aria-expanded", "false");
    await expect.element(page.getByText("Resolved", { exact: true })).not.toBeInTheDocument();
  },
);

test(
  "with touch, a tap reveals the folded lines of a long text and opens the complete values",
  { tags: [Features.Tickets, Browsers.Touch], meta: meta("TICKET-ACTIVITY-TC-0002:_G4vcKkG") },
  async () => {
    await page.viewport(390, 844);
    open([event("e1", "ada", [change("title", lines("the old line"), lines("the new line"))])]);
    await userEvent.click(eventOf("ada"));
    const folded = page.getByText("Show unchanged lines (6)");
    const first = page.getByText("line 1", { exact: true });
    await expect.element(folded, { timeout: 10_000 }).toBeVisible();
    await expect.element(first).not.toBeInTheDocument();

    await userEvent.click(folded);

    await expect.element(first).toBeVisible();

    await userEvent.click(page.getByRole("button", { name: "Show complete values" }));

    await expect.element(page.getByText("Before", { exact: true })).toBeVisible();
    await expect.element(page.getByText("After", { exact: true })).toBeVisible();
    await expect.element(page.getByText(/the old line/)).toBeVisible();
    await expect.element(page.getByText(/the new line/)).toBeVisible();
  },
);

test(
  "on a phone, long values, long diff lines and many pages do not scroll the history sideways",
  { tags: [Features.Tickets, Browsers.Touch], meta: meta("TICKET-ACTIVITY-TC-0003:G7ICHmCj") },
  async () => {
    const unbroken = "x".repeat(70);
    const longLine = "word".repeat(100);
    await page.viewport(390, 844);

    open(
      [
        event("e1", "a".repeat(60), [
          change("status", unbroken, `${unbroken}y`),
          change("title", `first\n${longLine}`, `second\n${longLine}`),
        ]),
      ],
      30,
    );

    await userEvent.click(eventOf("aaaa"));

    await expect.element(page.getByRole("button", { name: "Show complete values" })).toBeVisible();
    await expect.element(page.getByText(`${unbroken}y`, { exact: true })).toBeVisible();
    await expect.poll(() => document.querySelector(".cm-content"), { timeout: 10_000 }).not.toBeNull();
    expect(fitsWindow(page.getByText(`${unbroken}y`, { exact: true }).element())).toBe(true);
    expect(fitsWindow(document.querySelector(".cm-content")!)).toBe(true);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    const pages = page.getByRole("navigation", { name: "History pages" });
    const controls = pages.getByRole("button").elements();
    expect(controls.length).toBeGreaterThan(2);

    for (const control of controls) {
      const { left, right } = control.getBoundingClientRect();
      // Controls are aligned to the edge, and Firefox places them at fractions of a pixel.
      expect(left).toBeGreaterThanOrEqual(-0.5);
      expect(right).toBeLessThanOrEqual(window.innerWidth + 0.5);
    }
  },
);
