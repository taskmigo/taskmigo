import type { Locator, Page } from "@playwright/test";

/** The values that a new Ticket and an existing one share. */
export class TicketForm {
  readonly title: Locator;
  readonly status: Locator;
  readonly description: Locator;
  readonly cancel: Locator;

  constructor(protected readonly page: Page) {
    this.title = page.getByLabel("Title", { exact: true });
    this.status = page.getByLabel("Status", { exact: true });
    // In Visual mode the description is another element.
    this.description = page.getByLabel("Description", { exact: true });
    this.cancel = page.getByRole("button", { name: "Cancel", exact: true });
  }

  async editMarkdown(): Promise<void> {
    await this.page.getByRole("button", { name: "Markdown", exact: true }).click();
  }
}
