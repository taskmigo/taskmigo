import axe from "axe-core";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Switch } from "./Switch";
import { Browsers, Features } from "../../../../../test/tags";

afterEach(cleanup);

test(
  "keyboard activation changes the labelled switch exactly once",
  { tags: [Features.UiKit, Browsers.Fine] },
  async () => {
    const changed = vi.fn();
    render(<Switch aria-label="Required" defaultChecked={false} onCheckedChange={changed} />);
    const control = page.getByRole("switch", { name: "Required" });
    (control.element() as HTMLElement).focus();
    await expect.element(control).toHaveFocus();
    await expect.element(control).toHaveAttribute("aria-checked", "false");
    await userEvent.keyboard(" ");
    await expect.element(control).toHaveAttribute("aria-checked", "true");
    expect(changed).toHaveBeenCalledTimes(1);
    expect(changed.mock.calls[0]?.[0]).toBe(true);
  },
);

test.each(["light", "dark"])(
  "labelled switch has a touch target and passes WCAG checks in %s theme",
  { tags: [Features.UiKit, Browsers.Touch] },
  async (theme) => {
    const root = document.documentElement;
    const previousClass = root.className;
    root.className = theme;
    try {
      const { container } = render(
        <div className="flex items-center gap-4">
          <Switch aria-label="Optional" defaultChecked={false} />
          <Switch aria-label="Required" defaultChecked />
          <Switch aria-label="Unavailable" disabled />
        </div>,
      );

      const bounds = page.getByRole("switch", { name: "Required" }).element().getBoundingClientRect();
      expect(bounds.width).toBeGreaterThanOrEqual(44);
      expect(bounds.height).toBeGreaterThanOrEqual(44);

      const report = await axe.run(container, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
      });

      expect(report.violations.map(({ id, nodes }) => ({ id, nodes: nodes.map(({ target }) => target) }))).toEqual([]);
    } finally {
      root.className = previousClass;
    }
  },
);
