import type { Locator, Page } from "@playwright/test";

/** A list with a filter panel, such as Tickets or People. */
export class ListPage {
  /** The search text in the open filter panel. */
  readonly searchText: Locator;
  readonly applyFilters: Locator;

  constructor(
    private readonly page: Page,
    private readonly path: string,
    searchLabel: string,
  ) {
    this.searchText = page.getByLabel(searchLabel);
    this.applyFilters = page.getByRole("button", { name: "Apply filters" });
  }

  async open(): Promise<void> {
    await this.page.goto(this.path);
  }

  /** Opens the filter panel, whose button counts the active filters. */
  async openFilters(): Promise<void> {
    await this.page.getByRole("button", { name: /^Filter( \(\d+\))?$/ }).click();
  }

  async search(text: string): Promise<void> {
    await this.openFilters();
    await this.searchText.fill(text);
    await this.applyFilters.click();
  }
}
