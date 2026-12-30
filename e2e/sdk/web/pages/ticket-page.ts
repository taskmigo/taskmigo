import type { Locator, Page } from "@playwright/test";

import { TicketForm } from "./ticket-form.ts";

/** The page that shows a Ticket and edits it. */
export class TicketPage extends TicketForm {
  readonly breadcrumb: Locator;
  readonly edit: Locator;
  readonly save: Locator;

  constructor(page: Page) {
    super(page);
    this.breadcrumb = page.getByRole("navigation", { name: "breadcrumb" });
    this.edit = page.getByRole("button", { name: "Edit ticket", exact: true });
    this.save = page.getByRole("button", { name: "Save changes", exact: true });
  }

  async open(id: string): Promise<void> {
    await this.page.goto("/org/default/tickets/" + id);
  }

  heading(title: string): Locator {
    return this.page.getByRole("heading", { name: title, exact: true });
  }
}
