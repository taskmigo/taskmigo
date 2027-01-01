import axe from "axe-core";
import { cleanup, render } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Badge } from "../badge/Badge";
import { Progress } from "../progress/Progress";
import { ToggleGroup, ToggleGroupItem } from "./ToggleGroup";
import { Browsers, Features } from "../../../../../test/tags";

afterEach(cleanup);

function Filter({ onChange }: { onChange?: (value: string) => void }) {
  const [value, setValue] = useState("all");

  return (
    <ToggleGroup
      aria-label="Filter by completion"
      value={value}
      onValueChange={(next) => {
        setValue(next);
        onChange?.(next);
      }}
    >
      <ToggleGroupItem value="all">All</ToggleGroupItem>
      <ToggleGroupItem value="incomplete">Incomplete</ToggleGroupItem>
    </ToggleGroup>
  );
}

test(
  "the arrow keys move between items and exactly one item stays pressed",
  { tags: [Features.UiKit, Browsers.Fine] },
  async () => {
    const changed = vi.fn();
    render(<Filter onChange={changed} />);
    const all = page.getByRole("button", { name: "All" });
    const incomplete = page.getByRole("button", { name: "Incomplete" });
    (all.element() as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");
    await expect.element(all).toHaveAttribute("aria-pressed", "true");
    expect(changed).not.toHaveBeenCalled();

    await userEvent.keyboard("{ArrowRight}{Enter}");
    await expect.element(incomplete).toHaveAttribute("aria-pressed", "true");
    await expect.element(all).toHaveAttribute("aria-pressed", "false");
    expect(changed.mock.calls).toEqual([["incomplete"]]);
  },
);

test.each(["light", "dark"])(
  "filter, progress and outcome badges pass WCAG checks in %s theme",
  { tags: [Features.UiKit, Browsers.Fine] },
  async (theme) => {
    const root = document.documentElement;
    const previousClass = root.className;
    root.className = theme;
    try {
      const { container } = render(
        <div className="bg-background p-4 text-foreground">
          <Filter />
          <Progress value={4} max={5} aria-label="Translation progress" />
          <Badge variant="success">Active</Badge>
          <Badge variant="warning">Unsaved</Badge>
          <Badge variant="accent">Modified</Badge>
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
