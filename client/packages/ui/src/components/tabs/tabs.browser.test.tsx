import axe from "axe-core";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "./Tabs";
import { Browsers, Features } from "../../../../../test/tags";

afterEach(cleanup);

function Example() {
  return (
    <Tabs defaultValue="general">
      <TabsList aria-label="Settings">
        <TabsTrigger value="general">General</TabsTrigger>
        <TabsTrigger value="templates">Templates</TabsTrigger>
      </TabsList>
      <TabsContent value="general" keepMounted>
        General settings
      </TabsContent>
      <TabsContent value="templates" keepMounted>
        <label htmlFor="draft">Draft label</label>
        <input id="draft" defaultValue="Original" />
      </TabsContent>
    </Tabs>
  );
}

test(
  "keyboard navigation selects a tab without destroying the inactive draft",
  { tags: [Features.UiKit, Browsers.Fine] },
  async () => {
    render(<Example />);
    const general = page.getByRole("tab", { name: "General" });
    const templates = page.getByRole("tab", { name: "Templates" });
    (general.element() as HTMLElement).focus();
    await userEvent.keyboard("{ArrowRight}{Enter}");
    await expect.element(templates).toHaveAttribute("aria-selected", "true");
    await page.getByLabelText("Draft label").fill("Updated");
    await general.click();
    await expect.element(general).toHaveAttribute("aria-selected", "true");
    await templates.click();
    await expect.element(page.getByLabelText("Draft label")).toHaveValue("Updated");
  },
);

test.each(["light", "dark"])(
  "tab semantics pass automated WCAG checks in %s theme",
  { tags: [Features.UiKit, Browsers.Fine] },
  async (theme) => {
    const root = document.documentElement;
    const previousClass = root.className;
    root.className = theme;
    try {
      const { container } = render(<Example />);
      await expect.element(page.getByRole("tab", { name: "General" })).toBeVisible();

      const report = await axe.run(container, {
        runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
      });

      expect(report.violations.map(({ id, nodes }) => ({ id, nodes: nodes.map(({ target }) => target) }))).toEqual([]);
    } finally {
      root.className = previousClass;
    }
  },
);
