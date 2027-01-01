import axe from "axe-core";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Checkbox } from "./index";
import { Label } from "../label";
import { Browsers, Features } from "../../../../../test/tags";

afterEach(cleanup);

test(
  "label and keyboard toggle a checkbox exactly once while the locked choice stays checked",
  { tags: [Features.UiKit, Browsers.Fine] },
  async () => {
    const changed = vi.fn();

    render(
      <>
        <Label htmlFor="title">
          <Checkbox id="title" checked disabled />
          Title
        </Label>
        <Label htmlFor="status">
          <Checkbox id="status" defaultChecked onCheckedChange={changed} />
          Status
        </Label>
      </>,
    );

    const status = page.getByRole("checkbox", { name: "Status" });
    const title = page.getByRole("checkbox", { name: "Title" });
    await expect.element(title).toBeDisabled();
    await expect.element(title).toHaveAttribute("aria-checked", "true");
    await page.getByText("Status").click();
    await expect.element(status).toHaveAttribute("aria-checked", "false");
    (status.element() as HTMLElement).focus();
    await userEvent.keyboard(" ");
    await expect.element(status).toHaveAttribute("aria-checked", "true");
    expect(changed.mock.calls.map((call) => call[0])).toEqual([false, true]);
  },
);

test.each(["light", "dark"])(
  "labelled checkbox passes automated WCAG checks in %s theme",
  { tags: [Features.UiKit, Browsers.Fine] },
  async (theme) => {
    const root = document.documentElement;
    const previousClass = root.className;
    root.className = theme;
    try {
      const { container } = render(
        <div className="space-y-2">
          <Label className="min-h-11 gap-3">
            <Checkbox defaultChecked />
            Visible
          </Label>
          <Label className="min-h-11 gap-3">
            <Checkbox />
            Hidden
          </Label>
          <Label className="min-h-11 gap-3">
            <Checkbox checked disabled />
            Locked
          </Label>
        </div>,
      );

      const report = await axe.run(container, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
      });

      expect(report.violations.map(({ id, nodes }) => ({ id, nodes: nodes.map(({ target }) => target) }))).toEqual([]);
    } finally {
      root.className = previousClass;
    }
  },
);
