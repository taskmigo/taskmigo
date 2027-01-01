import axe from "axe-core";
import { wcagContrast } from "culori";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Button, type ButtonVariant } from "./index";
import { Browsers, Features } from "../../../../../test/tags";

afterEach(cleanup);

test(
  "keyboard traversal skips disabled buttons and activates enabled buttons once",
  { tags: [Features.UiKit, Browsers.Fine] },
  async () => {
    const activate = vi.fn();
    const disabled = vi.fn();

    render(
      <>
        <Button>First</Button>
        <Button disabled onClick={disabled}>
          Disabled
        </Button>
        <Button onClick={activate}>Last</Button>
      </>,
    );

    const first = page.getByRole("button", { name: "First" });
    const last = page.getByRole("button", { name: "Last" });
    (first.element() as HTMLElement).focus();
    await userEvent.tab();
    await expect.element(last).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(activate).toHaveBeenCalledTimes(1);
    await userEvent.keyboard(" ");
    expect(activate).toHaveBeenCalledTimes(2);
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    await expect.element(first).toHaveFocus();
    expect(disabled).not.toHaveBeenCalled();
  },
);

test(
  "focusable disabled buttons retain focus without activation",
  { tags: [Features.UiKit, Browsers.Fine] },
  async () => {
    const activate = vi.fn();

    render(
      <>
        <Button>First</Button>
        <Button disabled focusableWhenDisabled onClick={activate}>
          Unavailable
        </Button>
      </>,
    );

    const first = page.getByRole("button", { name: "First" });
    const unavailable = page.getByRole("button", { name: "Unavailable" });
    (first.element() as HTMLElement).focus();
    await userEvent.tab();
    await expect.element(unavailable).toHaveFocus();
    await expect.element(unavailable).toHaveAttribute("aria-disabled", "true");
    await userEvent.keyboard("{Enter} ");
    expect(activate).not.toHaveBeenCalled();
  },
);

test.each(["light", "dark"])(
  "accessible names and automated WCAG checks in %s theme",
  { tags: [Features.UiKit, Browsers.Fine] },
  async (theme) => {
    const root = document.documentElement;
    const previousClass = root.className;
    root.className = theme;
    try {
      const { container } = render(
        <div style={{ background: "var(--background)", color: "var(--foreground)" }}>
          <Button>Save</Button>
          <Button variant="outline">Cancel</Button>
          <Button variant="secondary">Continue</Button>
          <Button variant="ghost">Back</Button>
          <Button variant="destructive">Delete</Button>
          <Button variant="destructive-outline">Remove</Button>
          <Button variant="link">Learn more</Button>
          <Button iconOnly aria-label="Add">
            <span aria-hidden="true">+</span>
          </Button>
        </div>,
      );

      await expect.element(page.getByRole("button", { name: "Add" })).toBeVisible();

      const report = await axe.run(container, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
      });

      expect(report.violations.map(({ id, nodes }) => ({ id, nodes: nodes.map(({ target }) => target) }))).toEqual([]);
    } finally {
      root.className = previousClass;
    }
  },
);

test(
  "referenced accessible name, description, expanded and pressed states",
  { tags: [Features.UiKit, Browsers.Fine] },
  async () => {
    render(
      <>
        <span id="action-name">Add field</span>
        <span id="action-help">Adds a field to this ticket</span>
        <Button iconOnly aria-labelledby="action-name" aria-describedby="action-help">
          <span aria-hidden="true">+</span>
        </Button>
        <Button aria-expanded={false} aria-controls="details">
          Details
        </Button>
        <Button aria-pressed={true}>Pin</Button>
        <div id="details" hidden>
          Ticket details
        </div>
      </>,
    );

    const add = page.getByRole("button", { name: "Add field" });
    await expect.element(add).toHaveAccessibleDescription("Adds a field to this ticket");
    await expect.element(page.getByRole("button", { name: "Details", expanded: false })).toBeVisible();
    await expect.element(page.getByRole("button", { name: "Pin", pressed: true })).toBeVisible();
  },
);

test(
  "axe detects a missing accessible name on an icon-only button",
  { tags: [Features.UiKit, Browsers.Fine] },
  async () => {
    const { container } = render(
      <Button iconOnly>
        <span aria-hidden="true">+</span>
      </Button>,
    );

    const report = await axe.run(container, { runOnly: ["button-name"] });
    expect(report.violations.map(({ id }) => id)).toEqual(["button-name"]);
  },
);

test(
  "disabled controls do not activate when clicked inside their visible bounds",
  { tags: [Features.UiKit, Browsers.Fine] },
  async () => {
    const activate = vi.fn();
    for (const focusableWhenDisabled of [false, true]) {
      const { unmount } = render(
        <div style={{ display: "inline-flex", padding: 8 }} data-testid="target">
          <Button disabled focusableWhenDisabled={focusableWhenDisabled} onClick={activate}>
            Unavailable
          </Button>
        </div>,
      );

      const target = page.getByTestId("target");
      const bounds = target.element().getBoundingClientRect();
      await target.click({ position: { x: bounds.width / 2, y: bounds.height / 2 } });
      expect(activate).not.toHaveBeenCalled();
      unmount();
    }
  },
);

const variants = [
  "default",
  "outline",
  "secondary",
  "ghost",
  "destructive",
  "destructive-outline",
  "link",
] as const satisfies readonly ButtonVariant[];

// Composite the ring's actual CSS color against the adjacent surface, including alpha.
function renderedColor(foreground: string, background: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Expected a 2D canvas context");
  }
  context.fillStyle = background;
  context.fillRect(0, 0, 1, 1);
  context.fillStyle = foreground;
  context.fillRect(0, 0, 1, 1);
  const rgb = context.getImageData(0, 0, 1, 1).data.slice(0, 3);

  return "#" + Array.from(rgb, (value) => value.toString(16).padStart(2, "0")).join("");
}

test.each(["light", "dark"])(
  "visible keyboard focus has 3:1 surface contrast across variants in %s theme",
  { tags: [Features.UiKit, Browsers.Fine] },
  async (theme) => {
    const root = document.documentElement;
    const previousClass = root.className;
    root.className = theme;
    try {
      const { container } = render(
        <div style={{ background: "var(--background)", padding: 16, display: "flex", flexWrap: "wrap", gap: 16 }}>
          <button type="button">Start</button>
          {variants.map((variant) => (
            <Button key={variant} variant={variant}>
              {variant}
            </Button>
          ))}
        </div>,
      );

      const surface = container.firstElementChild;
      if (!(surface instanceof HTMLElement)) {
        throw new TypeError("Expected a focus test surface");
      }
      const background = getComputedStyle(surface).backgroundColor;
      (page.getByRole("button", { name: "Start" }).element() as HTMLElement).focus();

      for (const variant of variants) {
        const action = page.getByRole("button", { name: variant });
        await userEvent.tab();
        await expect.element(action).toHaveFocus();
        const button = action.element();
        await expect.poll(() => button.matches(":focus-visible")).toBe(true);
        await expect.poll(() => getComputedStyle(button).boxShadow).not.toBe("none");
        const style = getComputedStyle(button);
        const ring = style.getPropertyValue("--tw-ring-color").trim();
        expect(CSS.supports("color", ring)).toBe(true);
        expect(wcagContrast(renderedColor(ring, background), background)).toBeGreaterThanOrEqual(3);
      }
    } finally {
      root.className = previousClass;
    }
  },
);
