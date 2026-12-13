import { cleanup, render } from "@testing-library/react";
import { wcagContrast } from "culori";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Button, type ButtonSize } from "./index";

afterEach(cleanup);

const sizes = [
  { size: "xs", height: 24, padding: 8, gap: 4, icon: 12, font: 12 },
  { size: "sm", height: 32, padding: 10, gap: 4, icon: 16, font: 14 },
  { size: "md", height: 36, padding: 12, gap: 8, icon: 16, font: 14 },
  { size: "lg", height: 44, padding: 10, gap: 6, icon: 16, font: 14 },
] as const satisfies readonly {
  size: ButtonSize;
  height: number;
  padding: number;
  gap: number;
  icon: number;
  font: number;
}[];

function element(name: string) {
  return page.getByRole("button", { name, exact: true }).element() as HTMLElement;
}

function computedColor(value: string) {
  const probe = document.createElement("span");
  probe.style.color = value;
  document.body.append(probe);
  const resolved = getComputedStyle(probe).color;
  probe.remove();

  return resolved;
}

function color(token: string) {
  return computedColor(`var(--${token})`);
}

test.each([320, 1024])("actual text and square bounds at viewport width %i", async (width) => {
  await page.viewport(width, 768);
  const coarse = matchMedia("(pointer: coarse)").matches;
  expect(coarse).toBe(navigator.maxTouchPoints > 0);
  try {
    render(
      <div>
        {sizes.map(({ size }) => (
          <div key={size}>
            <Button size={size}>
              <svg aria-hidden="true" viewBox="0 0 16 16">
                <path d="M0 8h16" />
              </svg>
              {size}
            </Button>
            <Button size={size} iconOnly aria-label={size + " icon"}>
              <svg aria-hidden="true" viewBox="0 0 16 16">
                <path d="M0 8h16" />
              </svg>
            </Button>
          </div>
        ))}
      </div>,
    );

    for (const { size, height, padding, gap, icon, font } of sizes) {
      const text = element(size);
      const square = element(size + " icon");
      const expectedHeight = coarse ? 44 : height;
      const styles = getComputedStyle(text);
      expect(text.getBoundingClientRect().height).toBe(expectedHeight);
      expect(square.getBoundingClientRect().height).toBe(expectedHeight);
      expect(square.getBoundingClientRect().width).toBe(expectedHeight);
      expect(text.getBoundingClientRect().width).toBeGreaterThanOrEqual(coarse ? 44 : height);
      expect(styles.paddingLeft).toBe(padding + "px");
      expect(styles.paddingRight).toBe(padding + "px");
      expect(styles.columnGap).toBe(gap + "px");
      expect(styles.fontSize).toBe(font + "px");
      expect(styles.fontWeight).toBe("500");
      expect(styles.borderTopLeftRadius).toBe("6px");
      expect(styles.borderTopWidth).toBe("1px");
      const svg = text.querySelector("svg");
      expect(svg?.getBoundingClientRect().width).toBe(icon);
      expect(svg?.getBoundingClientRect().height).toBe(icon);
    }
  } finally {
    await page.viewport(1024, 768);
  }
});

test.each(["light", "dark"])("semantic variant colors in %s theme", async (theme) => {
  const root = document.documentElement;
  const previousClass = root.className;
  root.className = theme;
  try {
    render(
      <>
        <Button>Primary</Button>
        <Button variant="outline">Outline</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="destructive">Destructive</Button>
        <Button variant="link">Link</Button>
        <Button disabled>Disabled</Button>
      </>,
    );

    expect(getComputedStyle(element("Primary")).backgroundColor).toBe(color("primary"));
    expect(getComputedStyle(element("Primary")).color).toBe(color("primary-foreground"));
    expect(getComputedStyle(element("Secondary")).backgroundColor).toBe(color("secondary"));
    expect(getComputedStyle(element("Secondary")).color).toBe(color("secondary-foreground"));
    const destructiveOpacity = theme === "dark" ? 20 : 10;
    const destructiveHoverOpacity = theme === "dark" ? 30 : 20;
    const destructiveBackground = computedColor(
      `color-mix(in oklab, var(--destructive) ${destructiveOpacity}%, transparent)`,
    );

    const destructiveHover = computedColor(
      `color-mix(in oklab, var(--destructive) ${destructiveHoverOpacity}%, transparent)`,
    );

    expect(getComputedStyle(element("Destructive")).backgroundColor).toBe(destructiveBackground);
    expect(getComputedStyle(element("Destructive")).color).toBe(color("destructive"));
    expect(getComputedStyle(element("Outline")).borderTopColor).toBe(color(theme === "dark" ? "input" : "border"));
    expect(getComputedStyle(element("Ghost")).color).toBe(color("foreground"));
    expect(getComputedStyle(element("Link")).color).toBe(color("primary"));
    expect(getComputedStyle(element("Disabled")).opacity).toBe("0.5");

    const expectedHover = computedColor("color-mix(in oklab, var(--primary), var(--foreground) 10%)");
    const hover = color("x-primary-hover");
    const foreground = color("primary-foreground");
    expect(hover).toBe(expectedHover);
    expect(hover).not.toBe(color("primary"));
    expect(wcagContrast(color("primary"), foreground)).toBeGreaterThanOrEqual(4.5);
    expect(wcagContrast(hover, foreground)).toBeGreaterThanOrEqual(4.5);

    if (matchMedia("(hover: hover)").matches) {
      await page.getByRole("button", { name: "Primary" }).hover();
      await expect.poll(() => getComputedStyle(element("Primary")).backgroundColor).toBe(hover);
      await page.getByRole("button", { name: "Outline" }).hover();
      await expect.poll(() => getComputedStyle(element("Primary")).backgroundColor).toBe(color("primary"));
      await page.getByRole("button", { name: "Destructive" }).hover();
      await expect.poll(() => getComputedStyle(element("Destructive")).backgroundColor).toBe(destructiveHover);
      expect(getComputedStyle(element("Destructive")).color).toBe(color("destructive"));
      await page.getByRole("button", { name: "Outline" }).hover();
      await expect.poll(() => getComputedStyle(element("Destructive")).backgroundColor).toBe(destructiveBackground);
    }

    element("Primary").focus();
    await userEvent.tab();
    await expect.element(page.getByRole("button", { name: "Outline" })).toHaveFocus();
    await expect.poll(() => getComputedStyle(element("Outline")).boxShadow).not.toBe("none");
  } finally {
    root.className = previousClass;
  }
});

// A 320 CSS-pixel viewport models reflow at 400% page zoom. Root font scaling
// exercises rem-based text resizing; neither is a native browser zoom command.
test.each([100, 200])("long labels stay on one line at 320px and %i percent root font size", async (percent) => {
  const root = document.documentElement;
  const previousFontSize = root.style.fontSize;
  await page.viewport(320, 768);
  root.style.fontSize = percent + "%";
  try {
    const activate = vi.fn();
    const label = "Save changes to this exceptionally long ticket description";
    const unbroken = "AnExtremelyLongUnbrokenActionLabelThatMustRemainReadable";

    const { container } = render(
      <div style={{ width: "100%", maxWidth: 288, display: "flex", flexDirection: "column", gap: 8 }}>
        {sizes.map(({ size }) => (
          <Button key={size} size={size} onClick={activate}>
            <svg aria-hidden="true" viewBox="0 0 16 16">
              <path d="M0 8h16" />
            </svg>
            <span>{size + " " + label}</span>
          </Button>
        ))}
        <Button onClick={activate}>{unbroken}</Button>
      </div>,
    );

    const frame = container.firstElementChild;
    if (!(frame instanceof HTMLElement)) {
      throw new TypeError("Expected a layout container");
    }
    const frameBounds = frame.getBoundingClientRect();
    const buttons = frame.querySelectorAll("button");
    expect(buttons).toHaveLength(5);
    const coarse = matchMedia("(pointer: coarse)").matches;

    for (const [index, button] of buttons.entries()) {
      const name = button.textContent ?? "";
      const bounds = button.getBoundingClientRect();
      const expectedSize = sizes[index] ?? sizes[2];
      const scale = percent / 100;
      expect(Number.parseFloat(getComputedStyle(button).fontSize)).toBe(expectedSize.font * scale);
      expect(bounds.height).toBe((coarse ? 44 : expectedSize.height) * scale);
      expect(bounds.left).toBeGreaterThanOrEqual(frameBounds.left - 1);
      expect(bounds.right).toBeLessThanOrEqual(frameBounds.right + 1);
      expect(button.scrollWidth).toBeLessThanOrEqual(button.clientWidth + 1);
      expect(button.scrollHeight).toBeLessThanOrEqual(button.clientHeight + 1);

      const text = button.querySelector("span");
      if (!text) {
        throw new Error("Expected a truncatable label");
      }
      const style = getComputedStyle(text);
      expect(style.whiteSpace).toBe("nowrap");
      expect(style.textOverflow).toBe("ellipsis");
      expect(style.overflowX).toBe("hidden");
      expect(text.scrollWidth).toBeGreaterThan(text.clientWidth);
      const range = document.createRange();
      range.selectNodeContents(text);
      // Chromium can return separate fragments for visible and ellipsized text on one line.
      const fragments = [...range.getClientRects()];
      expect(fragments.length).toBeGreaterThan(0);
      const lineTops = fragments.map(({ top }) => top);
      expect(Math.max(...lineTops) - Math.min(...lineTops)).toBeLessThanOrEqual(1);
      const textBounds = text.getBoundingClientRect();
      expect(textBounds.top).toBeGreaterThanOrEqual(bounds.top);
      expect(textBounds.bottom).toBeLessThanOrEqual(bounds.bottom);
      const icon = button.querySelector("svg");
      if (icon) {
        expect(icon.getBoundingClientRect().width).toBe(expectedSize.icon * scale);
      }

      const action = page.getByRole("button", { name, exact: true });
      await expect.element(action).toBeVisible();
      await expect.element(action).toHaveAccessibleName(name);
      await action.click();
      expect(activate).toHaveBeenCalledTimes(index + 1);
    }

    expect(frame.scrollWidth).toBeLessThanOrEqual(frame.clientWidth + 1);
    expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth + 1);
  } finally {
    root.style.fontSize = previousFontSize;
    await page.viewport(1024, 768);
  }
});
